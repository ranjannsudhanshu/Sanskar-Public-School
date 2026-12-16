const escapeHtml = value => String(value ?? "—").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

export function printSchoolReport(title, bodyHtml) {
  const popup = window.open("", "_blank", "width=960,height=760");
  if (!popup) {
    window.alert("Please allow pop-ups to print or save this report as PDF.");
    return;
  }

  popup.document.write(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  *{box-sizing:border-box}
  body{font-family:Arial,Helvetica,sans-serif;color:#202a35;margin:22px auto;max-width:900px;font-size:12px}
  .school-header{text-align:center;border:2px solid #263b52;padding:13px 12px 10px}
  .school-header h1{font-size:23px;letter-spacing:.5px;margin:0 0 5px;color:#182e46}
  .school-header p{margin:3px 0;font-size:11px}
  .school-meta{display:flex;justify-content:space-between;gap:12px;border:1px solid #263b52;border-top:0;padding:7px 9px;font-size:11px}
  .report-title{text-align:center;font-weight:700;font-size:17px;margin:17px 0 12px;text-decoration:underline;text-underline-offset:4px}
  .student-details{width:100%;border-collapse:collapse;margin:10px 0 14px}
  .student-details td{border:1px solid #536273;padding:7px 8px;width:25%;font-size:11px}
  .summary{display:flex;flex-wrap:wrap;gap:0;margin:12px 0}
  .summary>div{border:1px solid #536273;padding:8px 10px;min-width:120px;flex:1}
  .summary span{display:block;font-size:10px;color:#4b5563;margin-bottom:4px}
  .summary strong{font-size:14px}
  table.report-table{width:100%;border-collapse:collapse;margin:12px 0}
  .report-table th,.report-table td{border:1px solid #536273;padding:7px 8px;text-align:left;font-size:11px}
  .report-table th{background:#eef1f4;font-weight:700}
  .report-notes{margin-top:12px;font-size:10px;line-height:1.5}
  .signatures{display:flex;justify-content:space-between;gap:30px;margin:58px 8px 8px}
  .signatures span{border-top:1px solid #333;width:190px;text-align:center;padding-top:7px;font-size:11px}
  @page{size:A4 portrait;margin:12mm}
  @media print{body{margin:0;max-width:none}.school-header,.school-meta,.report-table th{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
</style>
</head>
<body>
  <header class="school-header">
    <h1>SANSKAR PUBLIC SCHOOL</h1>
    <p>Jigna Dubey, Bhore, Gopalganj, Bihar - 841426</p>
    <p>Contact: 8873500811 · Email: sanskarpublicschool2017@gmail.com</p>
  </header>
  <div class="school-meta">
    <span>Reg. No.: SSA/GPJ324</span>
    <span>UDISE: 10150300703</span>
    <span>Estd.: 2017</span>
  </div>
  <div class="report-title">${escapeHtml(title)}</div>
  ${bodyHtml}
  <div class="signatures"><span>Class Teacher</span><span>Principal Signature</span></div>
  <script>window.onload=()=>{window.focus();window.print();};</script>
</body>
</html>`);
  popup.document.close();
}
