import json,pathlib,hashlib,datetime,yaml
root=pathlib.Path.cwd();outdir=root/"prog/memory/plans/0067-messagebox-v4/execution-run/continuation-20261111/MB4-009";base=root/"prog";inputs={}
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def remember(p):inputs[str(p.relative_to(root))]=digest(p)
lock=base/"pnpm-lock.yaml";workspace=base/"pnpm-workspace.yaml";remember(lock);remember(workspace)
docs=list(yaml.safe_load_all(lock.read_text()));cfg=yaml.safe_load(workspace.read_text());graph=docs[1];rows=[];issues=[];installed={}
for directory in sorted((base/"node_modules/.pnpm").iterdir()):
 nm=directory/"node_modules"
 if not nm.is_dir():continue
 candidates=[p for p in nm.iterdir() if p.is_dir() and not p.is_symlink()]
 for scope in list(candidates):
  if scope.name.startswith("@"):candidates.extend(p for p in scope.iterdir() if p.is_dir() and not p.is_symlink())
 for p in candidates:
  f=p/"package.json"
  if not f.is_file():continue
  d=json.loads(f.read_text());key=d.get("name","")+"@"+d.get("version","");notices=[]
  for notice in p.iterdir():
   if notice.is_file() and any(notice.name.lower().startswith(x) for x in ["license","licence","copying","notice","copyright"]):
    notices.append(dict(path=str(notice.relative_to(root)),sha256=digest(notice),bytes=notice.stat().st_size))
  installed.setdefault(key,[]).append(dict(path=str(f.relative_to(root)),sha256=digest(f),name=d.get("name"),version=d.get("version"),engines=d.get("engines"),os=d.get("os"),cpu=d.get("cpu"),license=d.get("license",d.get("licenses")),notices=notices,lifecycle={k:v for k,v in d.get("scripts",{}).items() if k in ["preinstall","install","postinstall","prepare"]}))
for index,doc in enumerate(docs):
 for key,value in doc.get("packages",{}).items():
  sri=value.get("resolution",{}).get("integrity");entries=installed.get(key,[])
  rows.append(dict(document=index,package=key,lockIntegrity=sri,integrityStatus="declaration_only_not_download_or_store_bytes_verified",lockEngines=value.get("engines"),lockOs=value.get("os"),lockCpu=value.get("cpu"),installed=entries,installedStatus="present" if entries else "not_present_platform_optional_or_unverified"))
direct=[]
for importer,details in graph["importers"].items():
 mf=base/importer/"package.json";remember(mf);manifest=json.loads(mf.read_text())
 for kind in ["dependencies","devDependencies","optionalDependencies"]:
  for name,spec in manifest.get(kind,{}).items():
   entry=details.get(kind,{}).get(name);resolved=entry.get("version","").split("(")[0] if entry else None
   selected=cfg["catalog"].get(name) if spec=="catalog:" else None
   status="PASS" if entry and entry.get("specifier")==spec and (selected is None or str(selected)==resolved) else "MISMATCH"
   installedf=base/importer/"node_modules"/name/"package.json";actual=json.loads(installedf.read_text()) if installedf.is_file() else None
   if not str(resolved).startswith("link:") and (not actual or actual.get("version")!=resolved):status="MISMATCH"
   direct.append(dict(importer=importer,kind=kind,dependency=name,specifier=spec,catalog=selected,resolved=resolved,installedVersion=actual.get("version") if actual else None,status=status))
   if status!="PASS":issues.append(direct[-1])
known=json.loads((base/".cache/messagebox-v4/MB4-016/dependency-inventory.json").read_text());remember(base/".cache/messagebox-v4/MB4-016/dependency-inventory.json")
comparisons=[]
for e in known["inventory"]:
 key=e["dependency"]+"@"+e["resolved"].split("(")[0]
 if key in graph["packages"]:
  actual=graph["packages"][key].get("resolution",{}).get("integrity");comparisons.append(dict(package=key,expected=e.get("integrity"),actual=actual,status="PASS" if actual==e.get("integrity") else "MISMATCH"))
# Exact additive SRI from accepted immutable r4/r5 records, not a new network assertion.
additive={"jsdom@27.0.1":"sha512-SNSQteBL1IlV2zqhwwolaG9CwhIhTvVHWg3kTss/cLE7H/X4644mtPQqYvCfsSrGQWt9hSZcgOXX8bOZaMN+kA==","@playwright/test@1.64.1":"sha512-IaYGml/nSOiZWROfPtuIL7neuu9qDOZ3TNvNljUIrhDMxiGTgPjzj/g9p9RxpS2tSepPDRY+UwAaEeiKtUvIAg==","playwright@1.64.1":"sha512-HCrVhHr5QQuwYoswEUGTb7gGp522yflbv/ST8nF4sFWGuLjQCt17Q/EubpGGSNKYn1tsTCPZxqHhHCfVURu7UA==","playwright-core@1.64.1":"sha512-BC4s8y6SEVA6Q1rSxZTto8hI1KUI3xXlHGZgvGqP4IqPdI/a6FX9H29IDNz7vKo9l21b6LfYosScPL6M3xxyDQ==","bcryptjs@3.0.3":"sha512-GlF5wPWnSa/X5LKM1o0wz0suXIINz1iHRLvTS+sLyi7XPbe5ycmYI3DlZqVGZZtDgl4DmasFg7gOB3JYbphV5g=="}
for key,expected in additive.items():
 actual=graph["packages"].get(key,{}).get("resolution",{}).get("integrity");comparisons.append(dict(package=key,expected=expected,actual=actual,status="PASS" if expected==actual else "MISMATCH"))
for r in ["r4","r5"]:remember(base/("memory/plans/0067-messagebox-v4/execution-run/admissions/MB4-009-"+r+"/record.md"))
edges={key:value for key,value in graph["snapshots"].items() if key.startswith(("jsdom@","@playwright/test@","playwright@","playwright-core@","bcryptjs@"))}
policy={k:cfg.get(k) for k in ["catalogMode","minimumReleaseAge","minimumReleaseAgeExclude","allowBuilds","overrides"]}
missingnotices=[k for k,v in installed.items() if k in graph["packages"] and not any(e["notices"] for e in v)]
missinglicense=[k for k,v in installed.items() if k in graph["packages"] and not any(e["license"] for e in v)]
drift=[p for p,h in inputs.items() if digest(root/p)!=h]
report=dict(task="MB4-009",host="vladimir-CompName",cwd=str(root),at=datetime.datetime.now(datetime.timezone.utc).isoformat(),status="static_inventory_complete_executable_closure_pending",taskComplete=False,scope="Read-only manifest/lock/installed package metadata and top-level notices; no package code executed",inputHashes=inputs,inputDrift=drift,lockDocuments=len(docs),lockPackageCounts=[len(d.get("packages",{})) for d in docs],directEntries=direct,declaredIntegrityComparisons=comparisons,additiveEdges=edges,policy=policy,packages=rows,missingInstalledTopLevelNotices=missingnotices,missingInstalledLicenseMetadata=missinglicense,issues=issues,
limitations=["Lock SRI matches admitted metadata where compared; installed extracted files cannot be equated with original tarball SRI. No fresh downloads or cryptographic package-signature attestation.","Installed package engines are recorded verbatim; no broad semver/API execution compatibility is claimed.","Platform-specific packages absent locally are recorded, not automatically failures or proof of optionality.","Top-level notice scan does not cover nested bundled third-party notices, OS/browser images or legal approval.","Old016 advisory result predates additive graph; current audit remains unexecuted.","Static script deny/release-age policy is not a fresh package-manager enforcement test."],
remainingCommands={"authorization":"All below NOT RUN; require coordinator serialized executable window. No new Make/source changes needed.","cwd":str(root),"commands":["make -C prog SHELL=/bin/sh NPM_REGISTRY=https://registry.npmjs.org/ mb4-lock-verify","make -C prog SHELL=/bin/sh NPM_REGISTRY=https://registry.npmjs.org/ mb4-lock-verify","make -C prog SHELL=/bin/sh NPM_REGISTRY=https://registry.npmjs.org/ -f Makefile -f .cache/messagebox-v4/MB4-016/diagnostics.mk mb4-016-audit","make -C prog SHELL=/bin/sh tools-verify"],"execution":"Each command must be wrapped in direct ssh taskstree-local with one quoted remote argument beginning cd -- /home/vladimir/Documents/MessageBoxV4+. Capture command exit, stdout/stderr in own cache; record manifest/lock/Make/tools image hashes before, between and after both frozen installs. Do not accept changed hashes or audit transport/errors as zero advisories."},
passwordHandoff={"owner":"MB4-025","requirements":["Independent synthetic PHP bcrypt vectors costs10/12,2a/2b/2y,Unicode and71/72/73byte boundaries, malformed input","Current exact source-linked Node comparison and bounded KDF/concurrency/event-loop evidence","No automatic rehash or input normalization; preserve unsupported cost distinctions"],"implementationPerformed":False})
out=outdir/"MB4-009-inventory.json";out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
print(json.dumps(dict(path=str(out.relative_to(root)),sha256=digest(out),directEntries=len(direct),directIssues=len(issues),sriComparisons=len(comparisons),sriMismatches=[x for x in comparisons if x["status"]!="PASS"],missingNotices=missingnotices,missingLicenseMetadata=missinglicense,inputDrift=drift)))

