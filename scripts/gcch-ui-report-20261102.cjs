const fs = require('node:fs');
const path = require('node:path');
const batchDir = process.argv[2];
if (!batchDir) throw new Error('Batch directory is required.');
const batch = JSON.parse(fs.readFileSync(path.join(batchDir, 'batch-inventory.json'), 'utf8'));
if (batch.status === 'Running') throw new Error('Cannot report a batch that is still running.');
const staging = path.join(batchDir, 'ui-word-package');
if (fs.existsSync(staging)) throw new Error('Report staging already exists; refusing to overwrite.');
const escape = text => String(text ?? '').replace(/[<>&"']/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
const rows = [];
for (const item of batch.items) {
  const occurrences = [...new Map(item.occurrences.map(occurrence => [occurrence.surface, occurrence])).values()];
  const attempt = item.attempts.at(-1);
  for (const [index, occurrence] of occurrences.entries()) {
    const scenario = attempt?.scenarios.find(value => value.documentSurface === occurrence.surface);
    const status = scenario?.status || (item.status === 'Not applicable' ? 'Not applicable' : 'Not run');
    if (!['Passed', 'Failed', 'Not applicable', 'Not run'].includes(status)) throw new Error(`Non-final scenario status ${item.id}: ${status}`);
    rows.push({ item, occurrence, scenario, attempt, status, index: index + 1, total: occurrences.length });
  }
}
const counts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, rows.filter(row => row.status === status).length]));
if (batch.status === 'Completed with results' && JSON.stringify(batch.uiCounts) !== JSON.stringify(counts)) throw new Error('Final UI scenario count mismatch.');
const images = [];
const paragraphs = [];
const manifest = {
  source: batch.document, createdAt: new Date().toISOString(), runId: batch.runId, counts, scenarios: [],
  labels: { summary: 'UI 测试总结', passed: `UI 通过验证：${counts.Passed} 个`, failed: `UI 未通过验证：${counts.Failed} 个`,
    successEvidence: '5. 成功截图证据', failureEvidence: '5. 失败截图证据' },
};
const paragraph = (text, style = 'Normal') => paragraphs.push(`<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t xml:space="preserve">${escape(text)}</w:t></w:r></w:p>`);
const heading = text => paragraph(text, 'Heading2');
const uiPath = segments => {
  const values = segments.flatMap(text => String(text || '').replace(/\s*[.。]\s*$/, '').split('→')).map(text => text.trim()).filter(Boolean);
  return values.filter((text, index) => !index || text !== values[index - 1]).join(' → ');
};
function addImage(filename) {
  const buffer = fs.readFileSync(filename);
  if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`Invalid PNG: ${filename}`);
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const scale = Math.min(6.7 * 914400 / width, 6.3 * 914400 / height);
  const cx = Math.round(width * scale);
  const cy = Math.round(height * scale);
  const id = `image${images.length + 1}`;
  images.push({ id, filename });
  paragraphs.push(`<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${images.length}" name="${id}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`);
}
paragraph('Teams GCCH UI 测试报告', 'Title');
paragraph(`源文档：${path.basename(batch.document)}`);
paragraph(`本次执行：${batch.sessions?.[0]?.firstLoginAt || batch.session?.firstLoginAt || '未启动'} — ${batch.finishedAt || '未结束'}`);
for (const row of rows) {
  const { item, occurrence, scenario, attempt, status } = row;
  paragraphs.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  const title = `${item.id}${row.total > 1 ? ` / 场景 ${row.index}` : ''}`;
  paragraph(title, 'Heading1');
  heading('1. API 名称与基本信息');
  paragraph(occurrence.name || '源文档未提供操作名称');
  paragraph(item.method);
  paragraph(item.url);
  const python = [...new Set(item.occurrences.filter(value => value.surface === occurrence.surface).map(value => value.pythonFile).filter(Boolean))];
  paragraph(python.length ? python.join('；') : '源文档未提供／未找到 .py 文件名');
  heading('3. Teams UI 步骤');
  paragraph(uiPath([occurrence.surface]) || '源文档未提供可测试 UI 步骤');
  heading('4. Playwright 实际操作步骤');
  const operation = occurrence.name.replace(/\s*[–-]\s*(?:GET|POST|PATCH|PUT|DELETE)\s+\/.*$/i, '').trim();
  const prefix = `尝试 ${attempt?.number || '无'} / ${operation} – ${item.method} ${new URL(item.url).pathname.replace(/%7B/gi, '{').replace(/%7D/gi, '}')}：`;
  const steps = scenario?.steps || [];
  let actualPath = uiPath(steps.map(step => step.name));
  if (status === 'Passed') {
    if (!steps.length || steps.some(step => step.status !== 'Passed')) throw new Error(`Passed scenario has unfinished UI steps: ${title}`);
    paragraph(`${prefix}${actualPath} → Passed`);
  } else if (status === 'Failed') {
    if (!steps.some(step => step.status === 'Failed')) actualPath = uiPath([actualPath, '检查后续执行条件']);
    paragraph(`${prefix}${actualPath || '目标 UI 检查'}（阻塞点） → Failed`);
  } else {
    paragraph(`${prefix}${actualPath ? `${actualPath} → ` : ''}${status === 'Not applicable' ? '无可测试 UI' : 'Not run'}`);
  }
  const imageTitle = status === 'Passed' ? '5. 成功截图证据' : status === 'Failed' ? '5. 失败截图证据' : '5. 未执行／无截图';
  heading(imageTitle);
  let screenshot;
  if (['Passed', 'Failed'].includes(status)) {
    screenshot = status === 'Failed' ? scenario.failureScreenshot : scenario.finalScreenshot;
    if (screenshot && fs.existsSync(screenshot)) addImage(screenshot);
    else {
      if (!scenario.evidenceError) throw new Error(`Executed scene lacks screenshot and explicit evidence error: ${title}`);
      paragraph(`无法保存截图：${scenario.evidenceError}`);
    }
  } else {
    paragraph(scenario?.reason || item.reason || '该场景未执行，无截图。');
  }
  manifest.scenarios.push({ id: item.id, scene: row.index, surface: occurrence.surface, status, title: imageTitle, screenshot: screenshot || null, evidenceError: scenario?.evidenceError || null });
}
paragraph(manifest.labels.summary, 'Heading1');
paragraph(manifest.labels.passed);
paragraph(manifest.labels.failed);
if (counts['Not run']) paragraph(`未执行：${counts['Not run']} 个；未获消息发送等操作授权，或共享会话中断，具体原因见对应场景。`);
if (counts['Not applicable']) paragraph(`无可测试 UI：${counts['Not applicable']} 个；源文档明确未提供 Teams UI。`);
manifest.finalSummaryLine = paragraphs.at(-1);
manifest.finalSummaryText = manifest.finalSummaryLine.match(/<w:t[^>]*>(.*?)<\/w:t>/)[1];
fs.mkdirSync(path.join(staging, '_rels'), { recursive: true });
fs.mkdirSync(path.join(staging, 'word', '_rels'), { recursive: true });
fs.mkdirSync(path.join(staging, 'word', 'media'), { recursive: true });
for (const image of images) fs.copyFileSync(image.filename, path.join(staging, 'word', 'media', `${image.id}.png`));
const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${paragraphs.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr></w:body></w:document>`;
fs.writeFileSync(path.join(staging, 'word', 'document.xml'), xml);
fs.writeFileSync(path.join(staging, 'word', 'styles.xml'), '<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft YaHei"/><w:sz w:val="20"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style></w:styles>');
fs.writeFileSync(path.join(staging, 'word', '_rels', 'document.xml.rels'), `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${images.map(image => `<Relationship Id="${image.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${image.id}.png"/>`).join('')}</Relationships>`);
fs.writeFileSync(path.join(staging, '_rels', '.rels'), '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="document" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
fs.writeFileSync(path.join(staging, '[Content_Types].xml'), '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
manifest.imageCount = images.length;
manifest.apiCount = batch.items.length;
manifest.scenarioCount = rows.length;
fs.writeFileSync(path.join(batchDir, 'ui-report-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`REPORT_PACKAGE: ${rows.length} scenarios, ${images.length} images; UI counts ${JSON.stringify(counts)}`);
