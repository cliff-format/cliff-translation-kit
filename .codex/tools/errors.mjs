const advice = {
  REVIEW_SOURCE_REQUIRED: 'Check that original and translated pairs exist. Prose needs tracked originals from this kit.',
  REVIEW_REQUIRED: 'Check the specialist channels. Validate the saved file and dispatch remaining work or use reviewOnly for a saved draft.',
  REVIEW_BLOCKED: 'Resolve the reported issue within the authorized scope and repeat readback and review.',
  SPAN_WHITESPACE: 'Remove all boundary whitespace, then prepend leading and append trailing exactly. An empty string means NO space. Retry the whole batch.',
  READBACK_REQUIRED: 'Call read_batch on the saved path with view all and the indicated offset. Finish fragments, compare the translations, then retry.',
  QA_STATE: 'Check the local .translation QA file and permissions. Reopen the destination before retrying any write.',
  INVALID_ARGUMENTS: 'Correct the named fields using the tool schema and retry.',
  STALE_BATCH: 'Read the current batch again. Reconcile any file or glossary changes before retrying.',
  OUT_OF_BATCH: 'Use only IDs from this page. Read the page containing the other IDs separately.',
  PROTECTED: 'Keep this entry unchanged. Check its current status and request review if needed.',
  MESSAGE_MISMATCH: 'Compare the indicated branch with the source. Preserve variables, selectors, formatting options and markup.',
  MESSAGE_SYNTAX: 'Check the source and target message syntax and try the corrected candidate.',
  WIDTH_OVERFLOW: 'Shorten the candidate without losing meaning. Recheck it against all representative inputs.',
  SAMPLES_REQUIRED: 'Have a translator supply representative arguments for each dynamic message and retry.',
  RENDER_FAILED: 'Check variable names, values and runtime support. Retry with the required arguments.',
  VALIDATION_FAILED: 'Run validate on the file. Resolve reported conflicts within your edit permissions.',
  OUTPUT_EXISTS: 'Read the existing output and continue on that copy with its own revision.',
  FILE_ACCESS: 'Check the workspace-relative path, file permissions and dependencies. Use regular project files.',
  CHECK_SAVED: 'Reopen both files before retrying. Check for a partial save or concurrent edits.',
  STRUCTURE_CHANGED: 'Keep the Markdown and MDX structure. Edit only returned source spans and escape special characters.',
  EDIT_REJECTED: 'Inspect the reported issue and reread the affected resource before retrying.',
};

export class ToolError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export function requireThat(ok, message, code = 'EDIT_REJECTED', details) {
  if (!ok) throw new ToolError(code, message, details);
}

export function failure(error) {
  const io = Boolean(error.syscall);
  const code = error instanceof ToolError ? error.code : io ? 'FILE_ACCESS' : 'EDIT_REJECTED';
  const message = io ? error.code + ' accessing project resource' : String(error.message ?? error);
  return {code, message:message.slice(0,700), recovery:advice[code], ...error.details};
}
