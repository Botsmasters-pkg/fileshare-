/*CMD
  command: /pcSave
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

var fwChatObj = null;
if (request && request.message) {
  if (request.message.forward_from_chat) {
    fwChatObj = request.message.forward_from_chat;
  } else if (request.message.forward_origin && request.message.forward_origin.chat) {
    fwChatObj = request.message.forward_origin.chat;
  }
}
var hasForward = !!fwChatObj;
var rawText = (params && params.trim()) ? params.trim() : ((request && request.message && request.message.text) ? request.message.text.trim() : "");
rawText = rawText.replace(/^\/pcSave\s*/i, "").trim();

if (!hasForward && (!rawText || rawText === "❌ Cancel" || rawText === "/cancel" || rawText.toLowerCase() === "cancel")) {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.runCommand("/adminPostChannels");
  return;
}

var postChannels = Bot.getProperty("postChannels", []);
if (!Array.isArray(postChannels)) postChannels = [];

var existingMap = {};
for (var e = 0; e < postChannels.length; e++) {
  if (postChannels[e] && postChannels[e].id) {
    existingMap[postChannels[e].id.toString().toLowerCase()] = true;
  }
}

var added = [];
var skipped = [];

if (hasForward) {
  var fw = fwChatObj;
  var fwId = fw.username ? ("@" + fw.username) : fw.id.toString();
  var fwName = fw.title || fwId;
  var fwType = fw.username ? "public" : "private";
  if (!existingMap[fwId.toLowerCase()]) {
    existingMap[fwId.toLowerCase()] = true;
    postChannels.push({
      id: fwId,
      name: fwName,
      type: fwType,
      enabled: true,
      addedAt: Date.now()
    });
    added.push(fwName + " (" + fwId + ")");
  } else {
    skipped.push(fwId + " (duplicate)");
  }
} else {
  var lines = rawText.split(/[\r\n]+/);
  var tokens = (lines.length === 1 && rawText.indexOf("|") === -1) ? rawText.split(/[,\s]+/) : lines;
  for (var i = 0; i < tokens.length; i++) {
    var rawTok = tokens[i].trim();
    if (!rawTok) continue;

    var tok = rawTok;
    var customLink = "";
    if (rawTok.indexOf("|") !== -1) {
      var pipeParts = rawTok.split("|");
      tok = pipeParts[0].trim();
      customLink = (pipeParts[1] || "").trim();
    }

    var chId = "";
    var chType = "public";
    var chLink = customLink;
    if (tok.indexOf("http") === 0 || tok.indexOf("t.me/") !== -1 || tok.indexOf("telegram.me/") !== -1) {
      if (tok.indexOf("/+") !== -1 || tok.indexOf("joinchat") !== -1) {
        skipped.push(tok + " (invite link unsupported for posting, use -100 ID | inviteLink)");
        continue;
      }
      var cleanU = tok.replace(/https?:\/\/(?:t\.me|telegram\.me)\//i, "").replace("@", "").replace(/[/?#].*/, "").trim();
      if (cleanU) {
        chId = "@" + cleanU;
        chType = "public";
        if (!chLink) chLink = "https://t.me/" + cleanU;
      }
    } else if (tok.indexOf("@") === 0 && tok.length > 2) {
      chId = "@" + tok.replace("@", "").trim();
      chType = "public";
      if (!chLink) chLink = "https://t.me/" + tok.replace("@", "").trim();
    } else if (tok.match(/^-100\d{6,}$/) || tok.match(/^-\d{6,}$/) || tok.match(/^\d{8,}$/)) {
      chId = tok;
      if (chId.indexOf("-") !== 0) {
        chId = "-100" + chId.replace(/^100/, "");
      }
      chType = "private";
    } else {
      skipped.push(tok + " (invalid)");
      continue;
    }

    if (chId && !existingMap[chId.toLowerCase()]) {
      existingMap[chId.toLowerCase()] = true;
      postChannels.push({
        id: chId,
        name: chId,
        type: chType,
        link: chLink,
        enabled: true,
        addedAt: Date.now()
      });
      added.push(chId);
    } else if (chId) {
      skipped.push(chId + " (duplicate)");
    }
  }
}

if (added.length > 0) {
  Bot.setProperty("postChannels", postChannels, "json");
}
Bot.setProperty("admin_state_" + user.telegramid, "", "string");

var msg = "📡 <b>Post Channel Update</b>\n<code>———————————————————————</code>\n\n" +
  "• <b>Added:</b> <b>" + added.length + "</b>" + (added.length > 0 ? ("\n  <code>" + escapeHtml(added.join(", ")) + "</code>") : "") + "\n" +
  (skipped.length > 0 ? ("• <b>Skipped:</b> " + escapeHtml(skipped.slice(0, 5).join(", ")) + "\n") : "") +
  "• <b>Total Post Channels:</b> <b>" + postChannels.length + "</b>";

Api.sendMessage({
  chat_id: user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: {
    inline_keyboard: [
      [{ text: "📋 View Post Channels", callback_data: "/pcList", style: "primary" }],
      [{ text: "⬅️ Back to Post Channels", callback_data: "/adminPostChannels", style: "primary" }]
    ]
  }
});
