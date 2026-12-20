// Dán đoạn code này vào https://script.google.com -> Dự án mới -> Deploy -> Web app
// Execute as: Me | Who has access: Anyone
// (Tuỳ chọn) Đặt secret trùng với EMAIL_WEBHOOK_SECRET trên Supabase để tăng bảo mật.
var EXPECTED_SECRET = "";

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (EXPECTED_SECRET && payload.secret !== EXPECTED_SECRET) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: "Invalid webhook secret" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    var toList = Array.isArray(payload.to) ? payload.to : [];
    if (toList.length === 0 || !payload.subject || !payload.htmlContent) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: "Missing recipients, subject, or htmlContent" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    MailApp.sendEmail({
      to: toList.join(","),
      name: payload.senderName || "Yêu Mỗi Ngày",
      subject: payload.subject,
      htmlBody: payload.htmlContent,
      body: payload.textContent || ""
    });

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, sentCount: toList.length })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
