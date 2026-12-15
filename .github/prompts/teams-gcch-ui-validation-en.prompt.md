---
name: teams-gcch-ui-validation-en
description: "Extract Teams UI steps for a Graph endpoint from a Word document, reuse Template.js sign-in, generate and run a Playwright test, save screenshots, and report an evidence-backed availability conclusion."
argument-hint: "Provide only a document to validate all APIs sequentially, or specify an HTTP method and endpoint; AI generates test filenames"
agent: agent
---

# Automated Teams GCCH UI Validation

Complete a traceable workflow: document extraction → existing template reuse → new test creation → headed execution → evidence and conclusion. Do not merely provide sample code or an execution plan. Report in Chinese.

## Inputs and Defaults

Prioritize parameters supplied by the user in the current invocation. Otherwise, use the defaults below without asking the user to reconfirm them:

| Parameter | Default |
| --- | --- |
| Source document | `Inscope Override - GCCH - Feature Not Available.docx` in the workspace root |
| Target endpoint | Validate all APIs when the user supplies only a source document without an endpoint; if neither a document nor an endpoint is supplied, default to `GET https://graph.microsoft.us/v1.0/drive/items/{item-id}/content` |
| Existing template | `tests\GCCH-Template.js` in the workspace |
| New test file | Automatically named by AI based on the HTTP method, endpoint, and UI scenario, and saved in the currently configured test directory; the user does not need to supply a filename |
| Execution mode | Playwright headed mode, using the existing project configuration |
| Browser language | English, `locale: 'en-US'` |
| Browser time zone | The execution machine's local time zone, detected at runtime; do not fix it to UTC or a particular city |
| Failure investigation budget | Per API: at most 5 execution attempts, including the first, within 20 minutes; track each API independently in batch mode |
| Test data | You may define small, uniquely named, non-sensitive files or other necessary data |

Reference files: [Existing template](../../tests/GCCH-Template.js), [Playwright configuration](../../playwright.config.js), [Dependency manifest](../../package.json).

The user may specify a different endpoint, document, or UI scenario. In that case, extract the actual steps from the document again rather than applying the default download workflow. If multiple matches exist and the intended match cannot be uniquely identified, ask the user first.

### Batch Validation When Only a Document Is Supplied

- If the user supplies or attaches only one source document without an endpoint or filter, automatically enable full-document batch mode rather than applying the default single endpoint. An explicit endpoint limits validation to that endpoint. Apply an explicit filter to determine scope; ask first if it is ambiguous.
- Parse all document paragraphs and tables and build an API inventory before execution. Identify APIs by HTTP method, cloud hostname, API version, normalized path, and semantically significant query parameters, not path alone. Merge duplicate appearances in summary tables and details while retaining every section and `.py` association. Track distinct required UI scenarios for the same API separately; one successful scenario must not hide untested scenarios.
- Process APIs sequentially in first-appearance order. Do not sign in concurrently or launch multiple target tests. Safely prepare and record necessary data dependencies. In batch mode, generate a separate scenario module and evidence directory for each API, with one batch entry point invoking them sequentially in the same process. Scenario modules must not use `.spec.js` names, register tests, or initiate sign-in. Single-API mode still generates a standalone `.spec.js` test.
- Apply the 5-attempt, 20-minute investigation budget independently to each API; scenarios within an API share that budget. Stop repeating a successful API and proceed to the next. Do not end the document task after the first success. In batch mode, the success-stop rules and execution budgets below apply to the current API.
- Record individual failures, missing UI, undocumented steps, or exhausted budgets and continue with unaffected APIs. Mark APIs without Teams UI as `Not applicable`, and ambiguous mappings as `Inconclusive`; never silently omit them or invent operations. Do not replace UI validation with direct API calls merely to cover all APIs.
- Apply the "Test Operation Preauthorization" rules below to creation, modification, deletion, sending, and publishing. Do not repeatedly confirm individual steps within an explicitly authorized scope. Confirm ambiguous targets or scope first, and mark unauthorized items as not executed with a reason.
- Stop the batch if the user requests it or if account lockout, throttling, or shared authentication/environment blockers occur. Do not repeatedly trigger the same blocker on remaining APIs. Persist progress and deliver an interim report. Mark remaining APIs `Not run` with reasons, and do not claim full completion. Handle MFA through the existing manual-authorization rules.
- Persist a batch inventory containing API identifiers, associated `.py` files, test files, statuses, scenario results, attempts, duration, conclusions, and evidence paths. On resumption, process only unfinished items. Skip successful items only when evidence from this batch task remains intact and relevant code/environment has not changed; cite the original execution time instead of presenting it as a new run.
- Generate one consolidated Word report with sections for APIs and their required UI scenarios, using the concise format below. End the document with UI passed/failed counts; list unexecuted/no-testable-UI items separately, outside failure counts. Counts must reconcile with the inventory, including failures and unexecuted items. Save results incrementally after each API and generate the report from saved evidence when the batch finishes or is interrupted; do not rerun successful APIs to supplement the report.

### Test Operation Preauthorization: Create, Modify, Delete, Send, and Publish

- **The user has preauthorized all resources of the test account**: To complete the target UI test, AI may perform necessary creation, upload, editing, renaming, modification, deletion, message sending, comments/replies, post publishing, and Q&A interactions on resources owned or explicitly managed by the test account in the current test tenant. This includes newly created data and existing resources without requiring an itemized target list or repeated step-by-step approval.
- Authorization covers files, folders, chats, channels, teams, calendars, meetings, Planner plans/tasks, and other test resources within that scope. Non-sensitive test content may be sent/published directly in authorized chats, channels, and meetings. Visibility or access alone does not establish ownership or explicit management; authorization does not automatically extend to other accounts, tenants, or shared resources with unclear ownership.
- Before acting, verify that the signed-in identity is the intended test account, the tenant is correct, and the target falls within scope; record necessary sanitized identifiers. Ask for clarification only when identity/ownership is unclear, the operation exceeds the test's needs, or the user later narrows authorization. Do not request approval merely because a resource already exists. Authorization is not an instruction to delete or modify every resource: perform only actions required by the current scenario. Reuse suitable existing authorized resources first, preferring existing dedicated test objects when available; create new objects only when necessary under the scenario-fidelity rules below.
- Before acting, verify the current account/tenant, target object, and recipients with explicit locators to avoid same-name objects or state left by previous scenarios. Use non-sensitive content clearly labeled as an automation test for sends/posts. Do not send to unauthorized recipients or expand public visibility. Deleting, moving, overwriting, or bulk-operating on existing objects must fall within explicitly approved actions and targets.
- Record necessary non-sensitive original values before changing existing settings and restore them when authorized and safely possible. If restoration is impossible or the test requires retaining changes, record the actual changes and locations. After a send/delete timeout, check whether the action already took effect before retrying to prevent duplicate sends or actions. Record actual mutations and cleanup outcomes in JSON.
- This authorization does not elevate account permissions, bypass MFA, organizational policy, tool approvals, or access controls, or authorize changing `Template.js`, deleting source documents/test evidence, operating on production business data outside the test-account scope, public external sharing, or changing permissions/security settings. Such out-of-scope actions still require separate explicit authorization. Immediately honor any narrowing or revocation of authorization.

### Missing Conditions for the Current Account/Cloud: Fail, Capture, and Continue

- Features may differ by cloud, tenant, license, or account permissions. After sign-in and reaching the correct page, if an application, menu, tab, control, selectable object, or other necessary condition is missing, disabled, or explicitly restricted so subsequent steps cannot run, mark the current test **`Failed`**, not passed, skipped, or `Not applicable`.
- Confirm page readiness within the current step's bounded wait and inspect the actual page. A first unmatched query alone does not establish feature absence. Do not repeatedly rewrite locators or rerun a confirmed missing-feature case. End the current item once the condition is confirmed unmet, without exhausting all 5 attempts/20 minutes. Do not install apps, acquire licenses, elevate permissions, switch accounts, or change clouds without authorization to force completion.
- Before leaving the page, capture the failure screenshot showing the current page and the expected location of the missing/disabled control or the restriction message. Record the API, necessary sanitized cloud/account identifiers, failed step, expected condition, actual observation, error/message, time, and screenshot path. If capture fails, explicitly record why and still persist the failure; never substitute another API's screenshot.
- Mark remaining steps in the current item `Not run`, referring to the failed step. Restore a defined starting page in the same authenticated context and proceed to the next scenario/API; one missing feature must not stop the batch. Independently inspect and record subsequent items rather than copying the failure to untested cases.
- **Record test failure separately from availability**: `status: Failed` means the item could not complete. If evidence confirms that the target UI is missing or restricted for the current account/cloud, record `availability: Not Available`, limited to that context. If only test data or prerequisite objects are missing, or locator/loading issues remain possible, still record failure but use `Inconclusive` for availability; do not infer that the API or entire cloud lacks support. Administrative APIs with no mapped testable UI remain `Not applicable` under the original rule.
- Feature-specific permission/license restrictions fail only the current item; capture and continue. Session expiry, MFA, account lockout, throttling, browser/context loss, or confirmed batch-wide environment/access-policy blockers still require pausing the batch and applying authorized reauthentication rules; do not force execution to continue.
- Preserve all attempt failure records and screenshots in JSON and the batch inventory. In Word, show only each item's final-attempt UI result and one corresponding screenshot. Count UI statuses only, without mixing API availability conclusions. Continuing execution must not hide items that remain failed in the final runner status.

### Batch Mode: Initial Sign-In and In-Memory Session Reuse

1. **Initial sign-in**: In the single browser context created by the batch entry point, execute the "Open Teams" block from `Template.js` verbatim and verify Teams readiness. Do not modify the original template or copy credentials into another sign-in implementation.
2. **Subsequent APIs**: Pass that context and a page within it to scenario modules and execute them sequentially without calling sign-in again. Navigation or new pages within the same context are allowed, but do not create a context per API, clear authentication data, or launch another Playwright command. Persist results, screenshots, and budgets independently for every API and attempt.
3. **Execution structure**: Use one `.spec.js` batch entry point with a single Playwright test dispatching scenario modules sequentially. Do not rely on isolated default `{ page }` fixtures sharing sign-in across tests or assume `workers=1` shares sessions. Capture and persist API-level failures honestly, then continue or stop according to batch rules. The final runner status must reflect API failures/interruption rather than reporting the entire batch as passed merely because exceptions were caught. Do not preserve sessions through independent tests whose failures may restart the worker.
4. **Session expiry**: Check Teams readiness before each API. If execution encounters a sign-in redirect, an explicit reauthentication prompt, or loss of the browser/context, immediately pause the batch, persist progress and authentication-blocker evidence, and do not infer target-feature unavailability or attempt sign-in on subsequent APIs. An ordinary element timeout alone does not establish session expiry.
5. **Authorized reauthentication**: Use an interactive tool to confirm whether the user allows sign-in again through the original template. Only after approval, execute the same "Open Teams" block, preferably retaining the context if it still exists. If the process/context was lost, explicitly state that the original in-memory session cannot be recovered; after approval, create a context and sign in again, resuming only unfinished APIs without repeating successful ones. Reauthentication does not reset the current API's budget; exceeding it still requires separate approval.
6. **Memory only**: Do not export/import `storageState`, write cookies, tokens, localStorage/sessionStorage, or authentication-state files, or use persistent browser profiles or remote-debugging ports to transfer the session. Disable trace, HAR, video, and similar recording that could capture authentication information. The in-memory session cannot survive command/process boundaries; do not claim a saved session is available for automatic reuse next time.
7. **Lifecycle and isolation**: Before each API, restore a defined Teams starting page and clear leftover dialogs and selection state without clearing authentication, preventing cross-scenario interference. Close the task-owned context and browser after batch completion, user-requested stop, or interruption finalization. Retain the in-memory session while awaiting authorization only if its process is still alive. Report session interruptions, reauthentication approval, and timestamps, never session secrets.

## Mandatory Constraints

1. **Do not modify `Template.js`, copy its account credentials, or create a second sign-in implementation.**
2. Read the current files first. Do not assume that previously generated files, test data, sign-in state, or historical results still exist.
3. Reuse an existing sign-in helper if one exists and meets the requirements. If the template contains only inline sign-in code, extract and execute the block verbatim at runtime, from `// 打开 Teams / Open Teams.` through `// Teams 已打开 / Teams is opened.` Do not import and execute the entire template with its unrelated tests.
4. Before executing the extracted code, verify that both boundary markers exist and appear in the correct order. Report an error if a marker is missing; never silently bypass sign-in.
5. Keep the sign-in code unchanged. You may add surrounding waits, evidence capture, and result reporting. Do not bypass MFA, access policies, or permission controls.
6. Modify only files created for or directly related to this task, and preserve other people's changes. If an automatically generated filename already exists, generate a new unique name rather than overwriting the existing file. Revisions to this batch's own generated Word report are the exception: validate and replace the same file under the "Single Final Word File" rule below.
7. Do not write credentials, tokens, authentication state, cookies, or preauthenticated download URLs into new code, reports, or logs. Mask password and verification-code inputs in sign-in screenshots. Do not save traces containing authentication information.
8. Historical results and documented expectations are not the results of the current execution. Never fabricate `Available` or `Not Available` merely to satisfy a binary choice.

## 1. Extract Document Evidence

- Read paragraphs and tables in the DOCX, matching by HTTP method and endpoint path. Markdown formatting, URL-encoded braces, or accidental backticks in the input may be normalized before matching, but the endpoint's semantics must remain unchanged.
- Record the section, test script identifier, original Teams UI surface, complete steps, prerequisites, expected result, documented actual result, and any conflict with the override.
- Output only relevant passages; do not dump the entire document.
- If the DOCX is open in Word, you may read its ZIP/XML using shared read-only access. Do not close the user's Word process.
- If there is no Teams UI or the endpoint is restricted to administrative APIs, explicitly mark it `Not applicable`. Do not invent a UI workflow.

The following known document location for the default endpoint is a search hint only and must be verified during execution:

- `SharePoint – Drive Item` → `driveitem-get-content-format.py` → `Endpoint 1`.
- Original text: `OneDrice → My files → Select any file → .. (more options) → Download`.
- "OneDrice" is a misspelling of OneDrive.
- The document records a 302 download redirect, contradicting `FEATURE_NOT_AVAILABLE`. This does not prove that the current UI validation has passed.
- The document mentions "format conversion," but the UI steps above describe only a regular download. Do not claim that format conversion was verified unless a format-selection operation was actually performed.

## 2. Inspect and Reuse Existing Code

- Read the current template, Playwright configuration, dependency manifest, and directly relevant helpers. Do not install or upgrade dependencies without a concrete need.
- Identify reusable sign-in, Teams startup, app search, navigation, iframe, role-based locator, and interaction methods.
- Calculate the SHA-256 of `Template.js` before and after execution, and confirm in the results that it was not modified.
- The new test must match the current `testDir` and `testMatch`. Do not trigger the entire template or the full test suite just to run the new test.
- For the default scenario, reuse `View more apps`, `Search for apps`, `OneDrive`, `iframe[title="OneDrive"]`, `My files`, and the download-event listening pattern.
- Do not execute unrelated Calendar, Planner, Shared, or chat workflows from the template.

Set the execution context before creating the browser context:

- Explicitly use `test.use({ locale: 'en-US', timezoneId: localTimezone })` in the new test to override inherited project language and time-zone settings. If the batch entry point manually creates its shared context, explicitly pass the same options and other necessary project settings to `browser.newContext`, which does not automatically inherit every test use option. Do not modify `Template.js` or shared configuration.
- Detect `localTimezone` at runtime. Node.js `Intl.DateTimeFormat().resolvedOptions().timeZone` can supply an IANA time zone, but verify that the `TZ` environment variable or launch configuration has not overridden it to a zone different from the machine's local zone. If a Windows time-zone identifier requires conversion, use a reliable mapping rather than hard-coding the current city.
- In the browser, verify and record `navigator.language`, `Intl.DateTimeFormat().resolvedOptions().timeZone`, and the local UTC offset. Confirm English and the execution machine's local time zone. Explicitly report an error if detection or verification is impossible; do not silently fall back to UTC.
- An English locale does not necessarily override the Teams account's own display language. Check the actual page. If it remains non-English, do not change account preferences without permission; report a language prerequisite blocker and ask the user. Reports remain in Chinese.

## 3. Generate a Repeatable Executable Test Template

The test file should contain clear steps, necessary assertions, a run command, and evidence output locations, rather than serving only as a one-time recording replay.

Naming rules for the new test file:

- AI derives the name automatically from the HTTP method, endpoint resource, and UI action. Use lowercase ASCII and hyphens, and comply with the current `testMatch`. This project uses the `.spec.js` suffix.
- For example, the default download scenario could be named `gcch-get-drive-item-content-download.spec.js`. This is an example, not a fixed filename.
- Check the destination path before creation. If the name already exists, automatically append a timestamp or incrementing number until the name is unique, without asking the user. Subsequent fixes should modify only the file created for this task; do not create another file for every rerun.
- Actual execution commands, run instructions inside the test, evidence directories, and the final report must all use the filename generated for this task. Do not leave fixed example filenames in place.

### Preserve the Documented UI Scenario and Separate Preparation

- Treat the extracted Teams UI sequence as the target workflow, not merely a suggestion. Map each target action and checkpoint to the actual page before implementation. Adapt labels, app launch routes, iframe access, and locators only using observed UI evidence while preserving the documented action order and intent. Do not replace Task Chat with Comments or another superficially similar feature.
- For a workflow that opens an existing plan/task/file/chat/channel, first look for a suitable existing resource within the authorized test-account scope using bounded inspection. Do not force a `Personal`-only route, create a private plan, or create a new task solely because modification is authorized or because a fixture flag enables creation. Use a narrower resource scope only when required by the source scenario or verified authorization.
- Verify identity, tenant, and target scope using sufficient evidence, reusing still-valid checks within the shared session. Recheck when the target or relevant context changes, but do not add redundant ownership/navigation loops. Keep internal scope checks and assertions out of the report's main interaction path.
- If suitable data is absent and small, necessary test-data preparation can enable the same documented workflow, record the reason and perform only that preparation within the existing authorization and per-API budget. Keep it separate from target validation. Do not create data or take alternative routes to bypass a confirmed missing, disabled, or restricted feature. If preparation cannot complete or a required condition remains unmet, fail the current item, capture the blocker, mark subsequent target steps `Not run`, and continue with the next unaffected item.
- Keep separate structured records for `preparation`, `target`, and `verification` steps, including their actual order, statuses, and evidence. Associate target steps with the corresponding documented actions. Retain all setup, ownership checks, repeated navigation, and diagnostic events in JSON rather than concatenating the entire event log into the Word UI path.
- A preparation failure is an executed scenario failure, not proof that the target feature is unavailable. Record `status: Failed`, `failurePhase: preparation`, and `availability: Inconclusive`; identify the earliest target step not reached. A failure opening a task must not be reported as a Task Chat or Send failure. Pass only after all documented target actions and the final outcome assertions complete.

Default download scenario:

1. In single-API mode, execute the existing "Open Teams" block. In batch mode, execute it only for initial sign-in; subsequent APIs reuse the shared session and verify Teams app-bar readiness.
2. Click **View more apps** and enter `onedrive` in **Search for apps**.
3. Open **OneDrive** and wait for the target iframe.
4. Click **My files** and wait until the heading and file list are actually ready.
5. If test data needs to be created, upload a small, uniquely named text file through **Create or upload → Files**, with content determined by the test.
6. Locate the file in My files. The list may be virtualized, so use bounded UI scrolling and retries rather than assuming the file is always present in the DOM.
7. Click the file row's selection cell and assert that the checkbox is checked.
8. Open the row's **More Actions / More options** menu and confirm that **Download** is visible and enabled.
9. Start listening for the download event before clicking. Wait for the download to complete and save it in the evidence directory for this run.
10. Verify that there is no download error, the filename is correct, the byte count matches expectations, and the content matches the uploaded file.

Requirements for adapting to the actual page:

- The template's `Show more actions for this...` locator may come from Shared, whereas My files may use `More Actions`. Adapt locators only based on evidence from the actual page.
- Upload notifications may display the same filename more than once. Do not assert upload success using unscoped filename text; scope the locator to the file list and file row.
- If decorative checkbox layers intercept mouse events, click the actual selection cell and then assert selection. Do not hide the issue with forced clicks or direct DOM modifications.
- Use explicit readiness conditions and reasonable timeouts. Avoid long fixed sleeps or infinite loops.
- Avoid name collisions and overwrites when creating test data. Automatic cleanup is limited to clearly identifiable data created by this run. Delete/clean up existing resources only when the preauthorization above explicitly covers the objects and actions. Report retained remote data or changes and their locations.
- Do not infer that downloading is unavailable because a directory is empty, a test file is missing, an upload prerequisite failed, or a locator is incorrect.

## 4. Headed Execution and Iteration

Before execution, inspect the effective projects, project dependencies, setup/teardown, `retries`, `repeatEach`, and worker configuration. Select only one existing target browser project, usually Chromium; do not run every browser project without confirmation. Check whether imported helpers register extra tests or alter retry settings.

- Explicitly include `--project="<target-project-name>" --retries=0 --repeat-each=1 --workers=1 --no-deps` in each execution command. Do not use UI/watch mode or background execution loops. Ensure the new test has no suite-level retry override; if a declaration is needed, use `test.describe.configure({ retries: 0 })`.
- `--no-deps` prevents automatic dependency-project execution, but does not guarantee that all global setup/teardown is skipped. Verify beforehand that these flows do not repeat sign-in or perform other unauthorized actions. If the target requires setup, explain it and request authorization first; do not silently skip prerequisites or expand the execution scope.
- You may use `--list` with the same scope to verify that only the target test is discovered. For each execution report, check the project, test count, and actual attempt count. Do not present a pass after automatic retries as a single-attempt success.
- In batch mode, the test filename in these commands identifies the single batch entry point; `--list` should discover only that entry test. Dispatch scenarios sequentially inside it, not through multiple CLI commands intended to preserve a session. Each API's 5-attempt/20-minute budget starts at its first dispatch and covers preparation, validation, fixes, and manual waits. Charge initial shared sign-in to the first API. Explicit, bounded scenario retries must remain in the same process and obey stop-after-success and pause-on-shared-blocker rules. Charge initial entry discovery/launch failures to the first API's attempt count. Single-API mode still counts individual commands as described below.
- Do not cap the entire batch runner at the single-API 20-minute limit. Set bounded entry/global timeouts based on pending API count and budgets, while enforcing each API deadline in the dispatcher. Do not automatically restart the entry command and sign in after a crash. Request authorization under the session-loss rules; persisted progress supports resumption but contains no authentication state.

First use the user's requested path format with the execution restrictions above. Replace `<AI-generated-test-filename>` and `<target-project-name>` with the actual values and use the currently configured test directory. Do not execute the placeholders below literally:

```powershell
npx playwright test tests\<AI-generated-test-filename> --headed --project="<target-project-name>" --retries=0 --repeat-each=1 --workers=1 --no-deps
```

On Windows, Playwright's test filter argument may interpret backslashes as regular-expression escapes and return `No tests found`. If that happens, explain the cause and run the same test using its unique filename as the filter:

```powershell
npx playwright test <AI-generated-test-filename> --headed --project="<target-project-name>" --retries=0 --repeat-each=1 --workers=1 --no-deps
```

- Run a real headed test. Passing a syntax check, discovering a test, or inspecting screenshots alone does not count as completion.
- **Failure investigation budget: at most 5 execution attempts, including the first, within a total of 20 minutes, whichever limit is reached first.** Each target-test execution command counts as an attempt, including `No tests found` or browser-launch failures. Discovery-only `--list` commands do not count as attempts. Start the total timer at the first Playwright preflight or execution command, including execution, fixes, filter corrections, and manual MFA waits. Changing files or shells or signing in again must not reset it.
- Rerun only when failure evidence supports a concrete correction or there is new evidence. Stop early if the same failure has no new evidence or correction direction; do not mechanically use all 5 attempts. For confirmed unmet conditions, mark failure, capture evidence, and proceed under the rules above. Pause the batch on account lockout, throttling, or batch-wide access-policy blockers; a policy restricting one feature must not prevent unaffected items from running.
- Bound each test, the runner's global timeout, and manual waits by the remaining total budget, reserving time for evidence persistence and final reporting. When the budget is exhausted, start no new operations, terminate still-running processes belonging to this task, and save existing evidence. Budget exhaustion alone does not establish `Not Available`.
- Continue beyond the budget only with explicit user approval, recording the new limits; AI must not extend it autonomously. Stop immediately after success under the next rule, even if budget remains.
- **Stop repeating validation after success**: Within the current task, validation is complete once the target headed test passes in full, all required assertions are satisfied, and key screenshots and the result report are saved. Organize the evidence and deliver the result directly. Do not rerun, sign in again, upload data again, or repeat successful UI actions merely for "one more confirmation."
- Completing only sign-in, navigation, or some steps does not count as successful target validation. Perform necessary validation again only if the user explicitly requests a retest or if test code, configuration, or environment changes affecting the target behavior are made after success. This rule does not allow historical success to be presented as a current execution result.
- Do not modify or bypass the template's authentication flow to obtain success. If MFA appears, save evidence and use an interactive tool to ask whether the user will complete it manually in the browser or stop with an inconclusive result. If the user chooses to stop, do not rerun.
- Restore dependencies using the project's existing package-management approach only when dependencies are missing. Do not delete the user's evidence directories or terminate processes that do not belong to this task.

## 5. Persist Evidence

For each run, use `artifacts\<generated-test-filename-without-the.spec.js-suffix>\<unique-run-id>\` or an equivalent separate directory that will not be overwritten when Playwright cleans its test output on the next run.

Save:

- Screenshots of key successful steps and failures, including the full Teams page and target controls wherever possible.
- Each step's name, phase (`preparation`, `target`, or `verification`), status, timestamps, and screenshot path, plus the source-action mapping for target steps. Record the failure phase and earliest target step not reached when blocked. Explicitly mark unexecuted steps as `Not run`.
- The failed step, original error, and evidence-related errors such as screenshot capture failures.
- The downloaded filename, saved path, byte count, and content-verification result.
- Before-and-after hashes of `Template.js`, the current UI conclusion, the reasoning, and a structured JSON report.
- The actual browser language, local IANA time zone and UTC offset, selected project, runner retry/repeat settings, execution attempt count, elapsed time, remaining budget, and stop reason.
- Optionally, the target Graph request's method, sanitized path, and status code. Do not record request credentials or preauthenticated URLs.

Explicitly state if no request to the target Graph endpoint was observed. The browser may perform the same UI operation through SharePoint or another backend. UI success does not automatically prove that the target Graph URL was called directly or that a particular format conversion succeeded.

## 6. Decision Criteria and Final Delivery

- **Available**: The target UI operation completes in full, and its verifiable artifact or result satisfies the assertions. The default download scenario requires actually saving and verifying a file, not merely finding a menu.
- **Not Available**: The correct UI context has been reached, and credible evidence shows that the target feature is missing, disabled, or explicitly restricted by policy. Rule out loading, permission-context, selector, and test-data issues.
- **Inconclusive**: Authentication, MFA, network, environment, data, or automation failures prevent target validation. Do not force a conclusion that the feature is unavailable.
- **Not applicable**: The document explicitly provides no verifiable Teams UI.

Record test execution status separately using fields such as `Passed`/`Failed`/`Not run`. A test that reaches a step but cannot proceed because required conditions are missing must be `Failed`; assess availability separately using the evidence criteria above.

### Word Report (Primary Deliverable)

After execution, whether the outcome is success, failure, inconclusive, or not applicable, organize the results into a genuine `.docx` Word document, not just a Chat response. AI automatically determines one report name from the actual test filename, for example `<test-filename-without-the.spec.js-suffix>-report.docx`, and saves it in this task's separate evidence directory without overwriting the source document or reports from other batches. Word shows only the final attempt for each UI scenario. Keep complete retry history, environment, commands, API availability, and other details in JSON and original evidence rather than expanding them in Word.

#### Single Final Word File

- Retain only one final Word report per task/batch, keeping its filename and delivery path fixed once chosen. Evidence reviews, corrections, continuations, and report regeneration update that same file. Do not create revision copies with `-v2`, `-v3`, `-final`, `-reviewed`, timestamps, or similar suffixes, or archive old Word reports in subdirectories. A genuinely new batch still uses its own separate directory.
- Complete the evidence review first, then generate and validate a candidate in a temporary location, preferably using a non-`.docx` suffix for the temporary package. Publish or safely replace this batch's same final path only after validation succeeds. If generation, validation, or replacement fails, explicitly report the cause, retain any existing validated report, and state that it has not been updated. Do not use another filename to bypass file locks or permission errors, or forcibly close the user's Word process.
- Before delivery, clean up drafts, revision copies, and temporary Word files generated by this task and confirmed to be superseded, retaining only the final report. Delete only explicitly identified files generated for this batch, never source/reference documents, other batches' reports, JSON, screenshots, or original evidence. Record revision history in JSON rather than multiple Word files. Report cleanup failures explicitly; do not claim the single-file requirement is satisfied.

#### Heading Hierarchy and Styling: Follow the Specified Word Reference

- Use the workspace file `Inscope Override - GCCH - Feature Not Available (1).docx` as the read-only heading-style reference. Do not modify it. It controls heading presentation, not the API source document selected for this task. Copy only heading structure and formatting, not historical results, dates, counts, or API-execution conclusions.
- Follow the reference's main-title format: `Inscope API Override – <actual cloud name> Cloud`, for example `Inscope API Override – GCCH Cloud`, using its `Heading 1` style. Add the normal-text subtitle `Teams UI validation results` to identify a UI test report, not imply direct API validation. Determine the cloud name from the verified current environment rather than hard-coding GCCH from the example.
- **Heading 1**: The original feature-group name from the source document, for example `Outlook – Work Hours and Locations Setting`. Group in source-document order instead of giving every endpoint a generic "API name and basic information" heading.
- **Heading 2**: The exact associated `.py` filename, for example `workhoursandlocationssetting-list-recurrences.py`.
- **Heading 3**: `Endpoint N – <documented operation name> – <HTTP method> <path>`, for example `Endpoint 1 – List recurrences – GET /me/settings/workHoursAndLocations/recurrences`. Prefer the original Endpoint numbering within that `.py` file, not retry numbers. Distinguish multiple UI scenarios underneath using normal bold labels.
- Use genuine Word paragraph heading styles visible in the navigation pane, not merely enlarged/bold body text. Reuse effective font, size, color, and paragraph spacing from the corresponding reference styles. Preserve necessary theme definitions or resolve theme-based properties to equivalent explicit formatting. The inspected reference uses 20 pt for Heading 1, 16 pt for Heading 2, and heading color `#0F4761`; read Heading 3 and remaining properties from the reference instead of guessing.
- Merge common parent headings for the same feature group/`.py` file, showing each endpoint once within that grouping. Preserve multiple `.py` associations for one endpoint while deduplicating results under the existing UI-scenario counting rules; repeated headings must not inflate counts.
- If the heading reference is missing or unreadable, explicitly report the formatting prerequisite blocker rather than claiming matched styles. Retain results/evidence and request the reference file without rerunning UI validation.

Keep Word body text and explanations in Chinese while retaining original feature-group names, `.py` filenames, and Endpoint titles. Under each Heading 3, use the labels `1, 2, 3, 4` below as normal bold body text, not additional conflicting heading levels. Include the `.py` filename in item 1 rather than a separate item 2; do not add item 6 after each API:

1. **API name and basic information**: Include only the API/operation name documented, if provided, HTTP method, complete endpoint, and the exact corresponding `.py` filename on the next line. If the filename is missing, state "not provided/not found in the source document." Do not guess or substitute the Playwright filename.
2. **Teams UI steps**: Use only a concise `→`-separated sequence of pages, menus, actions, and the final checkpoint, retaining English UI labels. Example: `Teams → Calendar → … (More options) → Calendar settings → Work hours and location → Check if there is a repeated work schedule set from Monday to Sunday`. Derive the actual checkpoint from the document and target scenario; do not mechanically copy the example or invent requirements.
3. **Actual Playwright interaction steps**: Use `尝试 N / <operation name>：Teams → … → <final checkpoint> → Passed/Failed`. Do not show the HTTP method, API path, or full URL in this item. If the operation name includes these details, remove them before output, keeping only the operation name, such as `presence: setAutomaticLocation`. Retain the API method and address in their designated locations, such as API information and Endpoint headings. Always include the final attempt's actual target UI path, even if identical to item 2, using observed UI labels and mapping to the documented workflow. Collapse duplicate page names and repeated navigation without changing the order of target actions. Exclude fixture creation, ownership checks, internal assertions, and debugging events unless they are themselves documented target actions; retain them in JSON. Do not remove required target actions merely to shorten the report.
   - On target failure, include only target steps actually executed or checks actually attempted, mark the blocking point `（阻塞点）`, and end with `→ Failed`; do not present planned subsequent actions as executed. For example, if the plan opened but the task did not: `尝试 5 / Create a simple plannerTaskChatMessage：Teams → Planner → My plans → Open a plan → Open a task（阻塞点） → Failed`. Do not append Task Chat, Enter Content, or Send when they were not reached.
   - If preparation fails, show only the target path actually reached, followed by `测试数据准备（阻塞点） → Failed`; add one short Chinese sentence naming the preparation failure and first target action not reached. If no target action ran, use `尝试 N / <operation name>：测试数据准备（阻塞点） → Failed` and explicitly state that the target UI workflow was not reached. Never silently omit a preparation blocker, invent an executed target path, or attribute that failure to an untested feature.
   - If preparation succeeds, do not list its click-by-click route here. Mention it in at most one short Chinese sentence only when needed to explain a dependency or retained remote change. Omit commands, environment settings, code-reuse explanations, and debugging logs.
4. **Screenshot evidence**: Dynamically use the Chinese heading `成功截图证据` for final **UI status** `Passed`, or `失败截图证据` for `Failed`. Do not use the literal heading "Success or failure screenshot evidence." Embed only one representative screenshot from this scenario's final attempt beneath the heading: the completed target check on success or the blocking state on failure. Preserve aspect ratio and fit the page width; paths or links alone are insufficient. Do not mix in earlier-attempt images or associate the heading or success/failure with API responses, overrides, cloud support, or other conclusions. If capture is impossible, state why; do not fabricate evidence or rerun successful validation to obtain an image.

For unexecuted items or those without testable UI, retain the API information and known UI path. In item 3 explicitly state `Not run` or "no testable UI." Use the heading `未执行／无截图` in item 4 with a short reason rather than falsely labeling success or failure.

Add exactly one **UI test summary** at the very end of the Word document:

- `UI 通过验证：X 个`, counting each UI scenario with final `status: Passed`.
- `UI 未通过验证：Y 个`, counting each UI scenario with final `status: Failed`, including executed scenarios blocked by unmet conditions.
- If there are unexecuted/no-testable-UI items, separately state their counts and brief reasons. Exclude them from X and Y; do not treat them as executed failures.
- Count a retried scenario once using its final result. If one API has several required scenarios, identify and count them separately. Duplicate summary-table records do not increase counts. Success/failure means only UI test results and does not imply API or cloud availability.

Report generation and validation requirements:

- Prefer the project's existing DOCX generation tools. If a dependency is missing, establish the missing dependency first, then install only the minimum necessary dependency using the project's approach. Do not simply rename a Markdown/HTML file to `.docx`.
- Generate the report solely from saved results and screenshots. Do not restart the browser or repeat successful operations. Reserve budget for report generation; after the budget expires, finalize using existing evidence rather than extending UI validation to supplement the report.
- Before delivery, verify that exactly one Word report generated by this task remains in this batch's report directory and its subdirectories, and that it is the validated fixed final file. Link only that file in Chat; do not also deliver initial or revision copies.
- Verify that the generated file can be reopened and parsed as valid DOCX; feature groups/`.py` files/Endpoints use genuine Heading 1/2/3 styles with names and effective formatting matching the reference requirements; each scenario has items `1, 2, 3, 4`; the document ends with the UI test summary; and each executed scenario with captured evidence embeds exactly one image corresponding to its final result with a valid reference. Headings, paths, and counts must agree with final UI statuses in JSON. Check that each reported target action maps to the source workflow and saved execution evidence, setup/internal events are not expanded into the main path, and preparation blockers are explicitly distinguished from target failures. If rendering tools are available, inspect layout and image readability; otherwise explicitly state that visual inspection was not performed.
- If Word generation or validation fails, explicitly report the delivery failure and cause, retaining JSON and screenshots for repair. Do not claim that Word was generated, and do not change the UI conclusion because report generation failed.

In the final Chat response, briefly report in Chinese: a clickable path to the Word report, the new test file path, the final execution result and conclusion, a failure/blocker summary, and the evidence directory location. JSON and original screenshots are supplementary deliverables, not substitutes for the Word report.

Do not hard-code an `Available` conclusion from any particular run in this AI prompt file. Every invocation must recheck the current files and base its conclusion on new execution evidence.
