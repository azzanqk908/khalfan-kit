// Retry only a confirmed missing resume, before any assistant/tool activity.
// Retrying arbitrary failures could repeat an external action.
export async function* sessionQuery(query, request, onReset = () => {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let missing = false, activity = false, diagnostic = '';
    const options = { ...request.options, stderr: text => {
      diagnostic = (diagnostic + text).slice(-2000);
      missing ||= /No conversation found with session ID:/i.test(diagnostic);
      // Raw stderr can contain private tool data; retain only the classification.
    } };
    if (attempt) delete options.resume;
    try {
      for await (const message of query({ ...request, options })) {
        if (message.type === 'assistant' || message.type === 'stream_event'
          || message.type === 'user') activity = true;
        if (missing && !activity) continue;
        yield message;
      }
      if (!missing) return;
    } catch (error) {
      if (!missing || activity || attempt || !options.resume || options.abortController?.signal.aborted) throw error;
    }
    if (!missing || activity || attempt || !options.resume || options.abortController?.signal.aborted) {
      throw new Error('Backend session could not be resumed.');
    }
    onReset();
  }
}
