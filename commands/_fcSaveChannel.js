/*CMD
  command: /fcSaveChannel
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

var text = "";
if (params && params.trim() !== "") {
  text = params.trim();
} else if (request && request.message && request.message.text) {
  text = request.message.text.trim();
} else {
  text = Bot.getProperty("temp_last_text_" + user.telegramid, "");
}
text = text.replace(/^\/fcSaveChannel\s*/i, "").trim();

if (text === "/cancel" || text === "❌ Cancel" || text === "Cancel" || text.toLowerCase() === "cancel") {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");
  Bot.setProperty("temp_fc_id_" + user.telegramid, "", "string");
  Bot.setProperty("temp_fc_name_" + user.telegramid, "", "string");
  Bot.setProperty("temp_fc_type_" + user.telegramid, "", "string");
  Bot.setProperty("temp_fc_link_" + user.telegramid, "", "string");
  Bot.sendMessage("❌ Operation cancelled.");
  Bot.runCommand("/adminForceChannel");
  return;
}

var id = "";
var name = "";

if (fwChatObj) {
  id = fwChatObj.id.toString();
  name = fwChatObj.title || (fwChatObj.username ? ("@" + fwChatObj.username) : id);
} else if (text) {
  if (text.indexOf("/+") !== -1 || text.indexOf("joinchat") !== -1) {
    Api.sendMessage({
      chat_id: user.telegramid,
      text: "⚠️ <b>Please send the Channel Reference first (Step 1/3):</b>\n\nSend a forwarded channel post, <code>@channel_username</code>, or Numeric Chat ID (<code>-100...</code>).\n<i>(You will be asked for the Join URL in Step 3.)</i>",
      parse_mode: "HTML",
      reply_markup: { keyboard: [[{ text: "❌ Cancel", style: "danger" }]], resize_keyboard: true }
    });
    return;
  }

  if (text.indexOf("http") === 0 || text.indexOf("t.me/") !== -1 || text.indexOf("telegram.me/") !== -1) {
    var cleanUser = text.replace(/https?:\/\/(?:t\.me|telegram\.me)\//i, "").replace(/^t\.me\//i, "").replace(/^telegram\.me\//i, "").replace("@", "").replace(/[/?#].*/, "").trim();
    if (cleanUser && cleanUser.match(/^[A-Za-z0-9_]{3,}$/)) {
      id = "@" + cleanUser;
      name = id;
    }
  } else if (text.indexOf("@") === 0) {
    var cleanHandle = text.replace("@", "").replace(/[/?#\s].*/, "").trim();
    if (cleanHandle && cleanHandle.match(/^[A-Za-z0-9_]{3,}$/)) {
      id = "@" + cleanHandle;
      name = id;
    }
  } else if (text.match(/^-?100\d{5,}$/) || text.match(/^-\d{5,}$/) || text.match(/^\d{7,}$/)) {
    id = text.trim();
    if (id.indexOf("-") !== 0) {
      id = "-100" + id.replace(/^100/, "");
    }
    name = id;
  }
}

if (!id || id.indexOf("/fc") === 0) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "⚠️ <b>Invalid Channel Reference!</b>\n\nPlease forward a channel message, or send <code>@channel_username</code> or Numeric Chat ID (<code>-100...</code>).",
    parse_mode: "HTML",
    reply_markup: { keyboard: [[{ text: "❌ Cancel", style: "danger" }]], resize_keyboard: true }
  });
  return;
}

// Step 2: Store channel ID & title and ask for Channel Type
Bot.setProperty("temp_fc_id_" + user.telegramid, id, "string");
Bot.setProperty("temp_fc_name_" + user.telegramid, name || id, "string");
Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_type", "string");

var typeKeyboard = [
  [
    { text: "Public", style: "primary" },
    { text: "Private", style: "primary" },
    { text: "Join Request", style: "primary" }
  ],
  [
    { text: "❌ Cancel", style: "danger" }
  ]
];

Api.sendMessage({
  chat_id: user.telegramid,
  text: "✅ <b>Channel Reference Saved</b>\n" +
    "<code>———————————————————————</code>\n" +
    "• <b>Title:</b> " + escapeHtml(name || id) + "\n" +
    "• <b>ID:</b> <code>" + escapeHtml(id) + "</code>\n\n" +
    "👉 <b>Step 2/3 — Select Channel Type:</b>",
  parse_mode: "HTML",
  reply_markup: { keyboard: typeKeyboard, resize_keyboard: true }
});
