/**
 * Endpoint POST JSON untuk Portal React (Cloudflare / GitHub).
 * Tambahkan file ini ke project Google Apps Script (bersama Code.gs),
 * lalu klik Deploy > Manage deployments > Edit > New version > Deploy.
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '').trim();
    let data = null;

    if (action === 'getPublicFormConfig') {
      data = getPublicFormConfig();
    } else if (action === 'getSubmissionProgress') {
      data = getSubmissionProgress(body.progressId);
    } else if (action === 'submitApplication') {
      data = submitApplication(body.payload);
    } else if (action === 'adminLogin') {
      data = adminLogin(body.password);
    } else if (action === 'adminLogout') {
      data = adminLogout(body.token);
    } else if (action === 'adminGetDashboard') {
      data = adminGetDashboard(body.token, body.searchText || '');
    } else if (action === 'adminGetProcessProgress') {
      data = getAdminProcessProgress(body.token, body.progressId);
    } else if (action === 'adminIssueLoA') {
      data = adminIssueLoA(body.token, body.registration, body.updates, body.progressId);
    } else if (action === 'adminSendInvoice') {
      data = adminSendInvoice(body.token, body.registration, body.progressId);
    } else if (action === 'adminSendReceipt') {
      data = adminSendReceipt(body.token, body.registration, body.progressId);
    } else if (action === 'adminExecuteAll') {
      data = adminExecuteAll(body.token, body.registration, body.updates, body.progressId);
    } else {
      throw new Error('Action tidak dikenal: ' + action);
    }

    return jsonResponse_({ ok: true, data: data });
  } catch (err) {
    return jsonResponse_({ ok: false, error: errorMessage_(err) });
  }
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
