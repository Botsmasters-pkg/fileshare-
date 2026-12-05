/*CMD
  command: /fcSaveMultiple
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!user) return;

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var text = (params && params.trim()) ? params.trim() : ((request && request.message && request.message.text) ? request.message.text.trim() : "");
text = text.replace(/^\/fcSaveMultiple\s*/i, "").trim();

if (!text || text === "❌ Cancel" || text === "/cancel" || text.toLowerCase() === "cancel") {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.runCommand("/adminForceChannel");
  return;
}

var rawLines = text.split(/[\r\n,]+/);
var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels)) forceChannels = [];

var existingMap = {};
for (var e = 0; e < forceChannels.length; e++) {
  if (forceChannels[e] && forceChannels[e].id) {
    existingMap[forceChannels[e].id.toString().toLowerCase()] = true;
  }
}

var added = [];
var skipped = [];

for (var i = 0; i < rawLines.length; i++) {
  var line = rawLines[i].trim();
  if (!line) continue;

  // Support pipe-separated format: -100123 | https://t.me/+abc | request
  if (line.indexOf("|") !== -1) {
    var parts = line.split("|");
    var pId = (parts[0] || "").trim();
    var pLink = (parts[1] || "").trim();
    var pType = (parts[2] || "private").trim().toLowerCase();
    if (pType !== "request" && pType !== "public") pType = "private";

    if (pId && pLink) {
      if (pId.match(/^\d{8,}$/) && pId.indexOf("-") !== 0) {
        pId = "-100" + pId.replace(/^100/, "");
      }
      if (pLink.indexOf("http") !== 0) pLink = "https://" + pLink;

      if (!existingMap[pId.toLowerCase()]) {
        existingMap[pId.toLowerCase()] = true;
        forceChannels.push({
          id: pId,
          name: pId,
          type: pType,
          link: pLink,
          addedAt: Date.now(),
          expiryTime: 0,
          configuredMinutes: 0,
          expired: false,
          enabled: true
        });
        added.push(pId);
      } else {
        skipped.push(pId + " (duplicate)");
      }
      continue;
    }
  }

  // Otherwise split whitespace tokens on the line for public handles / links
  var tokens = line.split(/\s+/);
  for (var t = 0; t < tokens.length; t++) {
    var tok = tokens[t].trim();
    if (!tok) continue;

    var chId = "";
    var chLink = "";
    if (tok.indexOf("http") === 0 || tok.indexOf("t.me/") !== -1) {
      if (tok.indexOf("/+") !== -1 || tok.indexOf("joinchat") !== -1) {
        skipped.push(tok + " (invite link needs Chat ID | Link)");
        continue;
      }
      var cleanU = tok.replace(/https?:\/\/(t\.me|telegram\.me)\//i, "").replace("@", "").replace(/[/?#].*/, "").trim();
      if (cleanU) {
        chId = "@" + cleanU;
        chLink = "https://t.me/" + cleanU;
      }
    } else if (tok.indexOf("@") === 0 && tok.length > 2) {
      var cleanU2 = tok.replace("@", "").replace(/[/?#].*/, "").trim();
      chId = "@" + cleanU2;
      chLink = "https://t.me/" + cleanU2;
    } else {
      skipped.push(tok + " (invalid format)");
      continue;
    }

    if (chId && !existingMap[chId.toLowerCase()]) {
      existingMap[chId.toLowerCase()] = true;
      forceChannels.push({
        id: chId,
        name: chId,
        type: "public",
        link: chLink,
        addedAt: Date.now(),
        expiryTime: 0,
        configuredMinutes: 0,
        expired: false,
        enabled: true
      });
      added.push(chId);
    } else if (chId) {
      skipped.push(chId + " (duplicate)");
    }
  }
}

if (added.length > 0) {
  Bot.setProperty("forceChannels", forceChannels, "json");
}
Bot.setProperty("admin_state_" + user.telegramid, "", "string");

var resMsg = "✅ <b>Multiple Force Channels Processed</b>\n<code>———————————————————————</code>\n\n" +
  "• <b>Added:</b> <b>" + added.length + "</b>" + (added.length > 0 ? ("\n  <code>" + escapeHtml(added.join(", ")) + "</code>") : "") + "\n" +
  (skipped.length > 0 ? ("• <b>Skipped:</b> " + skipped.length + " (" + escapeHtml(skipped.slice(0, 5).join(", ")) + ")\n") : "") +
  "\n• <b>Total Force Channels:</b> <b>" + forceChannels.length + "</b>";

Api.sendMessage({
  chat_id: user.telegramid,
  text: resMsg,
  parse_mode: "HTML",
  reply_markup: {
    inline_keyboard: [
      [{ text: "📄 View Channel List", callback_data: "/fcList", style: "primary" }],
      [{ text: "⬅️ Back to Force Channels", callback_data: "/adminForceChannel", style: "primary" }]
    ]
  }
});
