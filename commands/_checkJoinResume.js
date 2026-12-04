/*CMD
  command: /checkJoinResume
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

function hasJoinRequest(chObj, uId) {
  if (chObj.type === "public") return false;
  var rId = chObj.id ? chObj.id.toString() : "";
  var noPrefix = rId.replace(/^-100|^-/, "");
  return !!(Bot.getProperty("join_req_" + rId + "_" + uId) ||
            Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_" + rId.toLowerCase() + "_" + uId));
}

var nextIndex = parseInt((params || "0").trim().split(/\s+/)[0] || "0");
var queue = Bot.getProperty("verify_queue_" + user.telegramid, []);

while (nextIndex < queue.length && hasJoinRequest(queue[nextIndex], user.telegramid)) {
  nextIndex++;
}

if (nextIndex < queue.length) {
  Api.getChatMember({
    chat_id: queue[nextIndex].id,
    user_id: user.telegramid,
    on_result: "/onCheckJoin " + nextIndex,
    on_error: "/onCheckJoin " + nextIndex
  });
  return;
}

var missingList = Bot.getProperty("verify_missing_" + user.telegramid, []);
if (!Array.isArray(missingList)) { missingList = []; }
var checkParam = Bot.getProperty("verify_param_" + user.telegramid, "none");

if (missingList.length > 0) {
  if (checkParam && checkParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, checkParam, "string");
  }

  var grid = [];
  var row = [];
  for (var i = 0; i < missingList.length; i++) {
    var uCh = missingList[i];
    var uLink = uCh.link || ("https://t.me/" + uCh.id.replace("@", ""));
    if (uLink.indexOf("http") !== 0) {
      uLink = "https://t.me/" + uLink.replace("@", "");
    }
    row.push({
      text: "📢 JOIN" + (uCh.name && uCh.name !== uCh.id ? (" " + uCh.name.slice(0, 12)) : (" #" + (i + 1))),
      url: uLink,
      style: "primary"
    });
    if (row.length === 2) {
      grid.push(row);
      row = [];
    }
  }
  if (row.length > 0) { grid.push(row); }
  grid.push([
    { text: "🔄 I Have Joined - Check Membership", callback_data: "/checkJoin " + checkParam, style: "primary" }
  ]);

  Api.sendMessage({
    chat_id: user.telegramid,
    text: "⚠️ <b>Channel Membership Incomplete</b>\n<code>———————————————————————</code>\n\n" +
      "You must join the missing channel" + (missingList.length > 1 ? "s" : "") + " below to unlock your file.\n\n" +
      "👉 Click <b>JOIN</b> for each channel below, then click <b>I Have Joined - Check Membership</b> (or join to auto-unlock):",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: grid },
    on_result: "/onPromptSent " + user.telegramid
  });
  return;
}

Bot.setProperty("live_verified_" + user.telegramid, "verified", "string");
var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
if (effectiveParam && effectiveParam !== "none") {
  Bot.setProperty("pending_file_" + user.telegramid, "", "string");
  Bot.runCommand("/downloadDirect " + effectiveParam, { verified: true });
} else {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
    parse_mode: "HTML"
  });
  Bot.runCommand("/showMenu");
}
