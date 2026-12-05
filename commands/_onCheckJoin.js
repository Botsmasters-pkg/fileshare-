/*CMD
  command: /onCheckJoin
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

var index = parseInt((params || "0").trim());
var queue = Bot.getProperty("verify_queue_" + user.telegramid, []);
var ch = queue[index];

if (!ch) return;

function hasJoinRequest(chObj, uId) {
  if (chObj.type === "public") return false;
  var rId = chObj.id ? chObj.id.toString() : "";
  var noPrefix = rId.replace(/^-100|^-/, "");
  return !!(Bot.getProperty("join_req_" + rId + "_" + uId) ||
            Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_-100" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_" + rId.toLowerCase() + "_" + uId));
}

var status = (options && options.result && options.result.status) ? options.result.status : "";
var isMember = (status === "member" || status === "administrator" || status === "creator" || (status === "restricted" && options.result.is_member));
var isVerified = isMember || (status !== "kicked" && hasJoinRequest(ch, user.telegramid));

var checkParam = Bot.getProperty("verify_param_" + user.telegramid, "none");
var missingList = Bot.getProperty("verify_missing_" + user.telegramid, []);
if (!Array.isArray(missingList)) { missingList = []; }

if (!isVerified) {
  var alreadyAdded = false;
  for (var mIdx = 0; mIdx < missingList.length; mIdx++) {
    if (missingList[mIdx] && missingList[mIdx].id === ch.id) {
      alreadyAdded = true;
      break;
    }
  }
  if (!alreadyAdded) {
    missingList.push(ch);
    Bot.setProperty("verify_missing_" + user.telegramid, missingList, "json");
  }
}

var nextIndex = index + 1;
while (nextIndex < queue.length && hasJoinRequest(queue[nextIndex], user.telegramid)) {
  nextIndex++;
}

if (nextIndex < queue.length) {
  // Break execution chain every 2 API checks so even nested callers (* -> /start) stay strictly <= 5 commands
  if (nextIndex >= 2 && nextIndex % 2 === 0) {
    Bot.run({
      command: "/checkJoinResume " + nextIndex,
      run_after: 1
    });
    return;
  }

  Api.getChatMember({
    chat_id: queue[nextIndex].id,
    user_id: user.telegramid,
    on_result: "/onCheckJoin " + nextIndex,
    on_error: "/onCheckJoin " + nextIndex
  });
  return;
}

// All enabled channels have been checked live!
if (missingList.length > 0) {
  if (checkParam && checkParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, checkParam, "string");
  }

  var oldPromptId = Bot.getProperty("pending_prompt_msg_" + user.telegramid, "");
  if (oldPromptId) {
    Bot.setProperty("pending_prompt_msg_" + user.telegramid, "", "string");
    try { Api.deleteMessage({ chat_id: user.telegramid, message_id: parseInt(oldPromptId), on_error: "/noop" }); } catch (e) {}
  }

  var grid = [];
  var row = [];
  var hasReqCh = false;
  for (var i = 0; i < missingList.length; i++) {
    var uCh = missingList[i];
    if (uCh.type === "request") hasReqCh = true;
    var uLink = (uCh.link || "").trim();
    if (!uLink && uCh.id && uCh.id.toString().indexOf("@") === 0) {
      uLink = "https://t.me/" + uCh.id.toString().replace("@", "");
    }
    if (uLink && uLink.indexOf("http") !== 0 && uLink.indexOf("-") !== 0) {
      uLink = "https://t.me/" + uLink.replace("@", "");
    }
    if (!uLink || uLink.indexOf("http") !== 0) continue;
    row.push({
      text: (uCh.type === "request" ? "📩 REQUEST " : "📢 JOIN ") + (uCh.name && uCh.name !== uCh.id ? uCh.name.slice(0, 12) : ("#" + (i + 1))),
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
      (hasReqCh ? "📩 <i>For Private Request channels, simply tap the button and send a Join Request — it verifies automatically without admin approval!</i>\n\n" : "") +
      "👉 Tap each button below, then click <b>I Have Joined - Check Membership</b> (or join to auto-unlock):",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: grid },
    on_result: "/onPromptSent " + user.telegramid
  });
  return;
}

// 🟢 ALL CHANNELS VERIFIED LIVE! Deliver file immediately
Bot.setProperty("live_verified_" + user.telegramid, "verified", "string");
Bot.setProperty("pending_prompt_msg_" + user.telegramid, "", "string");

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
