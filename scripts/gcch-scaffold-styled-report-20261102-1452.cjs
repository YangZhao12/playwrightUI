const fs = require('node:fs');
const path = require('node:path');
const filename = path.join(__dirname, 'gcch-ui-report-20261102-1452.cjs');
let source = fs.readFileSync(path.join(__dirname, 'gcch-ui-report-20261102.cjs'), 'utf8').replace(/\r\n/g, '\n');
function replaceOnce(before, after) {
  if (source.split(before).length !== 2) throw new Error(`Non-unique report scaffold anchor: ${before}`);
  source = source.replace(before, after);
}
function replaceLine(prefix, replacement) {
  const lines = source.split('\n');
  const indexes = lines.flatMap((line, index) => line.startsWith(prefix) ? [index] : []);
  if (indexes.length !== 1) throw new Error(`Non-unique report scaffold line: ${prefix}`);
  lines[indexes[0]] = replacement;
  source = lines.join('\n');
}
replaceOnce("if (batch.status === 'Running')", "const reference = JSON.parse(fs.readFileSync(path.join(batchDir, 'source-reference.json'), 'utf8').replace(/^\\uFEFF/, ''));\nif (batch.status === 'Running')");
replaceLine("const heading = text =>", `const heading = text => paragraphs.push(\`<w:p><w:pPr><w:pStyle w:val="Normal"/><w:keepNext/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">\${escape(text)}</w:t></w:r></w:p>\`);
manifest.headingStructure = [];
manifest.actualSteps = [];
const reportHeading = (text, level) => {
  const style = reference.headings['Heading' + level]?.id;
  if (!style) throw new Error('Missing source heading style ' + level);
  manifest.headingStructure.push({ text, level, style });
  paragraph(text, style);
};
const operationName = text => String(text || '').replace(/\\s*[–-]\\s*(?:GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)\\s+(?:https?:\\/\\/\\S+|\\/.*)$/i, '').trim();
const actual = text => { manifest.actualSteps.push(text); paragraph(text); };`);
replaceOnce("paragraph('Teams GCCH UI 测试报告', 'Title');",
  "reportHeading(`Inscope API Override – ${batch.cloud || 'Unverified'} Cloud`, 1);\nparagraph('Teams UI validation results');");
replaceOnce("for (const row of rows) {\n  const { item", "let currentSection;\nlet currentPython;\nlet currentApi;\nfor (const row of rows) {\n  const { item");
replaceOnce(`  paragraphs.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  const title = \`\${item.id}\${row.total > 1 ? \` / 场景 \${row.index}\` : ''}\`;
  paragraph(title, 'Heading1');`,
`  const primary = item.occurrences[0];
  const title = \`\${item.id}\${row.total > 1 ? \` / 场景 \${row.index}\` : ''}\`;
  if (item.id !== currentApi) {
    paragraphs.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    if (primary.section !== currentSection) {
      reportHeading(primary.section || '源文档未提供功能分组', 1);
      currentSection = primary.section;
      currentPython = undefined;
    }
    if (primary.pythonFile !== currentPython) {
      reportHeading(primary.pythonFile || '源文档未提供／未找到 .py 文件名', 2);
      currentPython = primary.pythonFile;
    }
    if (!primary.endpointNumber) throw new Error('Missing original Endpoint number: ' + item.id);
    const url = new URL(item.url);
    const documentedPath = (primary.endpointTitle || primary.name).match(/\\b(?:GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)\\s+(\\/.*)$/i)?.[1];
    const endpointPath = (documentedPath || url.pathname.replace(/^\\/(?:v1\\.0|beta)(?=\\/)/, '') + url.search).trim().replace(/%7B/gi, '{').replace(/%7D/gi, '}');
    reportHeading(\`Endpoint \${primary.endpointNumber} – \${operationName(primary.endpointTitle || primary.name)} – \${item.method} \${endpointPath}\`, 3);
    currentApi = item.id;
  }
  if (row.total > 1) heading(\`场景 \${row.index}：Endpoint \${occurrence.endpointNumber} – \${operationName(occurrence.endpointTitle || occurrence.name)}\`);`);
replaceOnce("heading('3. Teams UI 步骤');", "heading('2. Teams UI 步骤');");
replaceOnce("heading('4. Playwright 实际操作步骤');", "heading('3. Playwright 实际操作步骤');");
replaceLine("  const operation = ", "  const operation = operationName(occurrence.name);");
replaceLine("  const prefix = ", "  const prefix = `尝试 ${attempt?.number || '无'} / ${operation}：`;");
replaceOnce("paragraph(`${prefix}${actualPath} → Passed`);", "actual(`${prefix}${actualPath} → Passed`);");
replaceOnce("paragraph(`${prefix}${actualPath || '目标 UI 检查'}（阻塞点） → Failed`);", "actual(`${prefix}${actualPath || '目标 UI 检查'}（阻塞点） → Failed`);");
replaceOnce("paragraph(`${prefix}${actualPath ? `${actualPath} → ` : ''}${status === 'Not applicable' ? '无可测试 UI' : 'Not run'}`);",
  "actual(`${prefix}${actualPath ? `${actualPath} → ` : ''}${status === 'Not applicable' ? '无可测试 UI' : 'Not run'}`);");
source = source.replaceAll('5. 成功截图证据', '4. 成功截图证据').replaceAll('5. 失败截图证据', '4. 失败截图证据').replaceAll('5. 未执行／无截图', '4. 未执行／无截图');
replaceOnce("paragraph(manifest.labels.summary, 'Heading1');", "reportHeading(manifest.labels.summary, 1);");
replaceLine("fs.writeFileSync(path.join(staging, 'word', 'styles.xml')",
  "fs.copyFileSync(path.join(batchDir, 'source-styles.xml'), path.join(staging, 'word', 'styles.xml'));\nfs.mkdirSync(path.join(staging, 'word', 'theme'), { recursive: true });\nfs.copyFileSync(path.join(batchDir, 'source-theme.xml'), path.join(staging, 'word', 'theme', 'theme1.xml'));");
replaceOnce('<Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
  '<Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="theme" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>');
replaceOnce('</Types>', '<Override PartName="/word/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/></Types>');
replaceOnce("manifest.apiCount = batch.items.length;", "manifest.apiCount = batch.items.length;\nmanifest.sectionLabels = ['1. API 名称与基本信息', '2. Teams UI 步骤', '3. Playwright 实际操作步骤'];\nmanifest.referenceStyleFile = path.join(batchDir, 'source-styles.xml');\nmanifest.referenceThemeFile = path.join(batchDir, 'source-theme.xml');");
fs.writeFileSync(filename, source, { flag: 'wx' });
console.log(`Created ${path.basename(filename)} using the existing report builder with verified source-style overrides.`);
