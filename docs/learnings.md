# Learnings

One entry per notable run, 0 to 3 lines each. Format:
`YYYY-MM-DD [ERROR|WIN] (quality|security|process|domain) what happened, evidence (file:line, step) → what to repeat or avoid`
Without concrete evidence, don't log it.

2026-12-20 [ERROR] (process) `${PIPESTATUS[0]}` printed empty under zsh, so the exit code was not captured (build ticket 0) → run the gate without a pipe: `bash .agents/verify.sh > log 2>&1; echo $?`.
