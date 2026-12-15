const fs = require('node:fs');
const path = require('node:path');
const batchDir = process.argv[2];
if (!batchDir) throw new Error('Batch directory is required.');
const batch = JSON.parse(fs.readFileSync(path.join(batchDir, 'batch-inventory.json'), 'utf8').replace(/^\uFEFF/, ''));
const counts = Object.fromEntries(['Available', 'Not Available', 'Inconclusive', 'Not applicable', 'Not run'].map(value => [value, batch.items.filter(item => value === 'Not run' ? item.availability === null : item.availability === value).length]));
const statusCounts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, batch.items.filter(item => item.status === status).length]));
if (Object.values(counts).reduce((sum, count) => sum + count, 0) !== batch.items.length) throw new Error('Unknown or missing inventory status.');
if (batch.counts && JSON.stringify(batch.counts) !== JSON.stringify(counts)) throw new Error('Inventory count mismatch.');
const staging = path.join(batchDir, 'word-package');
if (fs.existsSync(staging)) throw new Error('Word staging directory already exists; refusing to overwrite.');
fs.mkdirSync(path.join(staging, '_rels'), { recursive: true });
fs.mkdirSync(path.join(staging, 'word', '_rels'), { recursive: true });
fs.mkdirSync(path.join(staging, 'word', 'media'), { recursive: true });
const escape = value => String(value ?? '').replace(/[<>&"']/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
const paragraphs = [];
const rels = [];
const seenImages = new Map();
let imageCounter = 0;
const p = (text, style = 'Normal') => paragraphs.push(`<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t xml:space="preserve">${escape(text)}</w:t></w:r></w:p>`);
const section = text => p(text, 'Heading2');
function image(filename, caption) {
  if (!filename) return;
  if (!fs.existsSync(filename)) {
    p(`截图缺失：${filename}；未使用其他运行的图片替代。`);
    return;
  }
  const buffer = fs.readFileSync(filename);
  if (buffer.subarray(1, 4).toString() !== 'PNG') throw new Error(`Not a PNG: ${filename}`);
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const displayWidth = 6.7 * 914400;
  const displayHeight = displayWidth * height / width;
  let relation = seenImages.get(filename);
  if (!relation) {
    relation = `image${++imageCounter}`;
    fs.copyFileSync(filename, path.join(staging, 'word', 'media', `${relation}.png`));
    rels.push(`<Relationship Id="${relation}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${relation}.png"/>`);
    seenImages.set(filename, relation);
  }
  p(caption, 'Caption');
  paragraphs.push(`<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${Math.round(displayWidth)}" cy="${Math.round(displayHeight)}"/><wp:docPr id="${paragraphs.length + 1}" name="${relation}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="${relation}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relation}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.round(displayWidth)}" cy="${Math.round(displayHeight)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`);
}
function table(rows) {
  paragraphs.push('<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>');
  for (const row of rows) paragraphs.push(`<w:tr>${row.map(cell => `<w:tc><w:p><w:r><w:t>${escape(cell)}</w:t></w:r></w:p></w:tc>`).join('')}</w:tr>`);
  paragraphs.push('</w:tbl>');
}
p('Teams GCCH UI 全量批量验证报告', 'Title');
p(`源文档：${path.basename(batch.document)}`);
p(`批次状态：${batch.status}；生成时间：${new Date().toISOString()}；所有结论只对应本次批次已保存证据。`);
p(`接口总数 ${batch.items.length}；已通过 ${counts.Available}；不可用 ${counts['Not Available']}；未确定 ${counts.Inconclusive}；不适用 ${counts['Not applicable']}；未执行 ${counts['Not run']}。`);
p(`独立测试状态统计：通过 ${statusCounts.Passed}；失败 ${statusCounts.Failed}；不适用 ${statusCounts['Not applicable']}；未执行 ${statusCounts['Not run']}。测试失败与可用性不是同一维度，不将两组数量重复相加。`);
p(`停止原因：${batch.stopReason || '顺序处理结束。'}；本报告没有把未执行项目视为通过。`);
p(`授权范围：${batch.authorization || '允许当前测试账号设置修改并恢复；允许本次专用数据操作；消息发送和既有数据删除不执行。'}`);
p(`语言/时区核验：${JSON.stringify(batch.environment || {})}；Windows 当地时区：${batch.windowsTimezone}。`);
p(`内存会话：${JSON.stringify(batch.session || {})}。未导出认证状态。`);
if (batch.settingsRestoration) {
  p(`设置收尾：${batch.settingsRestoration.status}，${batch.settingsRestoration.finishedAt}。仅核验原始工作周，不重测 API；重新打开设置后七个工作日选项均与首次基线一致。本次收尾修改数：${batch.settingsRestoration.changes.length}。此前四个恢复步骤的失败记录仍保留，不升级接口测试结果。`);
  image(batch.settingsRestoration.verificationScreenshot, `授权设置收尾｜${batch.settingsRestoration.finishedAt}｜Passed｜重新打开后原始工作周与基线一致。`);
}
table([['接口', '方法与路径', '测试状态', '可用性', '尝试次数'], ...batch.items.map(item => [item.id, `${item.method} ${new URL(item.url).pathname}${new URL(item.url).search}`, item.status, item.availability || '未评估', item.attempts.length])]);
for (const item of batch.items) {
  paragraphs.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  p(`${item.id} — ${item.occurrences[0].name || '根据 endpoint 推导'}`, 'Heading1');
  section('1. API 名称与基本信息');
  p(`${item.method} ${item.url}`);
  for (const occurrence of item.occurrences) {
    p(`名称：${occurrence.name || '源文档没有明确名称（根据 endpoint 推导）'}；章节：${occurrence.section}；段落索引：${occurrence.paragraph}。`);
    p(`前置条件：${occurrence.prerequisites}；权限：${occurrence.permissions}。`);
    p(`文档成功状态：${occurrence.documentedStatus}；GCCH 预期：${occurrence.expectedOnGcch}；历史实际：${occurrence.historicalActual}。`);
    p(`历史 override：${occurrence.historicalOverride}。以上是源文档记录，不是本次实测。`);
  }
  p(`源文档：${path.basename(batch.document)}；本次验证时间：${item.attempts[0]?.startedAt || '未执行'}。`);
  p(`最终记录为尝试 ${item.attempts.at(-1)?.number || '无'}，时间 ${item.attempts.at(-1)?.finishedAt || '未执行'}；此前尝试仅作调试／中断证据，不冒充本次重新执行。`);
  section('2. API 所在的 Python 文件');
  for (const occurrence of [...new Map(item.occurrences.map(value => [value.pythonFile + value.pythonPath, value])).values()]) {
    p(`${occurrence.pythonFile || '源文档未提供／未找到'}；路径：${occurrence.pythonPath || '源文档未提供／未找到'}。`);
  }
  section('3. Teams UI 步骤');
  for (const surface of new Set(item.occurrences.map(value => value.surface))) p(surface || '源文档未提供明确 UI 步骤。');
  section('4. Playwright 实际操作步骤');
  if (!item.attempts.length) p(`未执行 → ${item.reason}`);
  for (const attempt of item.attempts) {
    if (!attempt.scenarios.length) p(`尝试 ${attempt.number} → 未进入目标 UI → ${item.reason}`);
    for (const scenario of attempt.scenarios) {
      const steps = scenario.steps.map(step => `${step.name}${step.status === 'Failed' ? '（阻塞点）' : ''}`);
      p(`尝试 ${attempt.number} / ${scenario.name}：${steps.length ? steps.join(' → ') : '未执行目标 UI'} → ${scenario.status}。`);
    }
  }
  section('5. 成功或失败截图证据');
  let hasImage = false;
  for (const attempt of item.attempts) {
    for (const scenario of attempt.scenarios) {
      const passed = scenario.steps.filter(step => step.screenshot);
      for (const step of [passed[0], passed.at(-1)].filter((step, index, values) => step && values.indexOf(step) === index)) {
        image(step.screenshot, `尝试 ${attempt.number}｜${step.name}｜${step.status}｜${step.finishedAt}｜实际成功步骤截图。`);
        hasImage = true;
      }
      if (scenario.failureScreenshot) {
        image(scenario.failureScreenshot, `尝试 ${attempt.number}｜${scenario.name}｜${scenario.status}｜${scenario.finishedAt}｜${scenario.reason}`);
        hasImage = true;
      }
      if (scenario.evidenceError) p(`截图／证据采集错误：${scenario.evidenceError}`);
      if (scenario.evidenceReview) p(`截图复核：${scenario.evidenceReview.at}；${scenario.evidenceReview.observation}；原始自动化错误保留在 JSON 的 evidenceReview.originalReason 中。`);
    }
  }
  if (item.id === 'api-001' && batch.session?.failureScreenshot) {
    image(batch.session.failureScreenshot, `共享登录阻塞｜${batch.session.interruptedAt}｜${batch.stopReason}；认证区域已遮蔽。`);
    hasImage = true;
  }
  if (!hasImage) p(`无目标截图：${item.reason}${batch.session?.screenshotError ? `；采集错误：${batch.session.screenshotError}` : ''}。未伪造证据。`);
  if (item.status === 'Passed') p('最终无失败。');
  section('6. 运行完成后的总结');
  p(`最终测试状态：${item.status}；可用性：${item.availability || '未评估'}。依据：${item.reason}`);
  p(`UI：以本节实际步骤和断言为限。直接 API：${item.attempts.map(attempt => attempt.directApiConclusion).filter(Boolean).join('；') || '未执行；没有目标请求证据。'} 格式转换：不适用。`);
  p(`尝试 ${item.attempts.length}/5；累计耗时 ${item.attempts.at(-1)?.totalElapsedMs || 0} ms；每接口上限 20 分钟；停止原因：${item.attempts.at(-1)?.stopReason || batch.stopReason || item.reason}。`);
  p(`原模板 SHA-256（前）：${batch.templateHashBefore}；（后）：${batch.templateHashAfter || '尚未核验'}；未修改：${batch.templateUnchanged ?? '尚未核验'}。`);
  p(`当前登录模板：${batch.templateFile || 'Template.js'}；先前模板记录：${JSON.stringify(batch.templateHistory || [])}。`);
  if (['api-019', 'api-020', 'api-021', 'api-022'].includes(item.id) && batch.settingsRestoration) p(`恢复收尾：${batch.settingsRestoration.status}。后续独立授权的设置核验确认原始工作周已保留；原接口运行的恢复步骤仍记失败，不以收尾通过掩盖原失败。证据：${batch.settingsRestoration.verificationScreenshot}`);
  p(`下载校验：本源文档目标没有下载场景，本项无下载产物。保留的远端测试数据：${JSON.stringify(batch.state || {})}。`);
  for (const attempt of item.attempts) {
    for (const scenario of attempt.scenarios || []) {
      if (scenario.remainingSteps?.length) p(`后续未执行：${scenario.remainingSteps.map(step => `${step.name} [${step.status}]：${step.reason}`).join('；')}`);
    }
  }
  p(`JSON 清单：${path.join(batchDir, 'batch-inventory.json')}；接口证据：${item.evidenceDirectory || '未执行，无接口证据目录'}；场景模块：${item.testFile || '未调度'}。`);
}
p('报告校验说明', 'Heading1');
p('使用原生 Open XML ZIP 包生成真实 DOCX；六章节、图片关系、接口数和统计会程序化核验。未找到可用 Word/LibreOffice 命令行渲染工具，未进行视觉版式检查。');
const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${paragraphs.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr></w:body></w:document>`;
fs.writeFileSync(path.join(staging, 'word', 'document.xml'), xml);
fs.writeFileSync(path.join(staging, 'word', 'styles.xml'), '<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft YaHei"/><w:sz w:val="20"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="Caption"/><w:rPr><w:sz w:val="18"/></w:rPr></w:style></w:styles>');
fs.writeFileSync(path.join(staging, 'word', '_rels', 'document.xml.rels'), `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${rels.join('')}</Relationships>`);
fs.writeFileSync(path.join(staging, '_rels', '.rels'), '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="document" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
fs.writeFileSync(path.join(staging, '[Content_Types].xml'), '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
console.log(`Built report package: ${batch.items.length} APIs, ${batch.items.length * 6} required sections, ${imageCounter} unique images.`);
