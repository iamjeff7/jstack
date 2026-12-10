# TASK <id>

- Id: <id>
- Mode: <mode>
- Isolation: <isolation>
- Explainer: <explainer>
- Status: active
- Branch: <branch>
- Workdir: <workdir>
- Base: <base>
- Owns: <owns>
- Proof: proof
- Created: <date>

## Intent

<intent>

## Notes

- State files and proof live in this directory. Prototype rounds live in `prototypes/<component>/DESIGN.md` with numbered generation directories. DECISIONS.md and STATUS.md stay at project level.
- Close with `jstack task close <id> --merge` or `--abandon`. Closed tasks move to `.jstack/archive/tasks/`, never deleted.
