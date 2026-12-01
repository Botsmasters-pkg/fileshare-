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

function hasJoinRequest(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  var noPrefix = rId.replace(/^-100|^-/, "");
  var withPrefix = "-100" + noPrefix;

  return Bot.getProperty("join_req_" + rId + "_" + uId) ||
    Bot.getProperty("join_req_" + lId + "_" + uId) ||
    Bot.getProperty("join_req_@" + cId + "_" + uId) ||
    Bot.getProperty("join_req_" + cId + "_" + uId) ||
    Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
    Bot.getProperty("join_req_" + withPrefix + "_" + uId);
}

function markChannelJoined(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  var noPrefix = rId.replace(/^-100|^-/, "");
  var withPrefix = "-100" + noPrefix;

  Bot.setProperty("user_joined_" + rId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + lId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_@" + cId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + cId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + noPrefix + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + withPrefix + "_" + uId, true, "boolean");
}

var parts = (params || "").split(" ");
var nextIndex = parseInt(parts[0] || "0");

var queue = Bot.getProperty("verify_queue_" + user.telegramid, []);

// Skip any channels with pending join requests
while (nextIndex < queue.length && hasJoinRequest(queue[nextIndex].id, user.telegramid)) {
  markChannelJoined(queue[nextIndex].id, user.telegramid);
  nextIndex++;
}

if (nextIndex < queue.length) {
  var nextChannel = queue[nextIndex];
  Api.getChatMember({
    chat_id: nextChannel.id,
    user_id: user.telegramid,
    on_result: "/onCheckJoin " + nextIndex,
    on_error: "/onCheckJoin " + nextIndex
  });
} else {
  var missingList = Bot.getProperty("verify_missing_" + user.telegramid, []);
  if (!Array.isArray(missingList)) { missingList = []; }
  var checkParam = Bot.getProperty("verify_param_" + user.telegramid, "none");
  var targetChatId = user.telegramid;

  if (missingList.length > 0) {
    Bot.setProperty("live_verified_" + user.telegramid, "", "string");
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
    if (row.length > 0) {
      grid.push(row);
    }
    grid.push([
      { text: "🔄 I Have Joined - Check Membership", callback_data: "/checkJoin " + checkParam, style: "primary" }
    ]);

    Api.sendMessage({
      chat_id: targetChatId,
      text: "⚠️ <b>Channel Membership Incomplete</b>\n<code>———————————————————————</code>\n\n" +
        "You must join the missing channel" + (missingList.length > 1 ? "s" : "") + " below to unlock your file.\n\n" +
        "👉 Click <b>JOIN</b> for each channel below, then click <b>I Have Joined - Check Membership</b>:",
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: grid }
    });
    return;
  }

  // All channels verified!
  for (var q = 0; q < queue.length; q++) {
    markChannelJoined(queue[q].id, user.telegramid);
  }

  Bot.setProperty("live_verified_" + user.telegramid, "verified", "string");
  var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
  if (effectiveParam && effectiveParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
    Bot.runCommand("/downloadDirect " + effectiveParam, { verified: true });
  } else {
    Api.sendMessage({
      chat_id: targetChatId,
      text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
      parse_mode: "HTML"
    });
    Bot.runCommand("/showMenu");
  }
}
