p = 'proof/run.mjs'
t = open(p, encoding='utf-8').read()
old = 'const procs = [];'
new = ('console.log("DBG_PATH_HAS_DOTNET=" + ((process.env.PATH || "").toLowerCase().indexOf("dotnet") !== -1));\n'
 'console.log("DBG_CWD=" + process.cwd());\n'
 'try { console.log("DBG_WHICH=" + require("child_process").execSync("where dotnet").toString().trim()); } catch (e) { console.log("DBG_WHERE_FAIL=" + e.status); }\n'
 'const procs = [];')
assert old in t
t = t.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(t)
print('patched')
