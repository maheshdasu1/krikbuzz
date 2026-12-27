/**
 * Krikbuzz mail relay. Sends sign-up codes and password reset links from your own Gmail.
 *
 * 1. Sign in to the admin Gmail account, open https://script.google.com and create a project.
 * 2. Paste this file into Code.gs.
 * 3. Project Settings > Script Properties: add SECRET with a long random value.
 * 4. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Authorise it.
 * 5. Put the web app URL in MAIL_WEBHOOK_URL and the same secret in MAIL_WEBHOOK_SECRET.
 */
function doPost(e) {
  var reply = function (result) {
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  };
  try {
    var body = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || body.secret !== secret) return reply({ ok: false, error: 'unauthorised' });
    MailApp.sendEmail({ to: body.to, subject: body.subject, body: body.text, name: 'Krikbuzz Live' });
    return reply({ ok: true });
  } catch (error) {
    return reply({ ok: false, error: String(error) });
  }
}
