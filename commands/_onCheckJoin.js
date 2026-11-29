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

var parts = (params || "").split(" ");
var index = parseInt(parts[0] || "0");
var checkParam = parts.slice(1).join(" ") || "none";

var queue = Bot.getProperty("verify_queue_" + user.telegramid, []);
var ch = queue[index];

function markChannelJoined(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  Bot.setProperty("user_joined_" + rId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + lId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_@" + cId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + cId + "_" + uId, true, "boolean");
}

function clearChannelJoined(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  Bot.setProperty("user_joined_" + rId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_" + lId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_@" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + rId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + lId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_@" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + cId + "_" + uId, false, "boolean");
}

if (ch) {
  var status = (options && options.result && options.result.status) ? options.result.status : "";
  var isMember = (status === "member" || status === "administrator" || status === "creator" || (status === "restricted" && options.result.is_member));

  if (ch.type === "request") {
    var rId = ch.id ? ch.id.toString() : "";
    var hasReq = Bot.getProperty("join_req_" + rId + "_" + user.telegramid);
    if (isMember) {
      markChannelJoined(ch.id, user.telegramid);
    } else if (hasReq && status !== "kicked") {
      markChannelJoined(ch.id, user.telegramid);
    } else {
      clearChannelJoined(ch.id, user.telegramid);
      var unjoined = Bot.getProperty("verify_unjoined_" + user.telegramid, []);
      unjoined.push(ch);
      Bot.setProperty("verify_unjoined_" + user.telegramid, unjoined, "json");
    }
  } else {
    if (isMember) {
      markChannelJoined(ch.id, user.telegramid);
    } else {
      clearChannelJoined(ch.id, user.telegramid);
      var unjoined = Bot.getProperty("verify_unjoined_" + user.telegramid, []);
      unjoined.push(ch);
      Bot.setProperty("verify_unjoined_" + user.telegramid, unjoined, "json");
    }
  }
}

var nextIndex = index + 1;

if (nextIndex < queue.length) {
  // Check next channel directly with Api.getChatMember
  var nextChannel = queue[nextIndex];
  Api.getChatMember({
    chat_id: nextChannel.id,
    user_id: user.telegramid,
    on_result: "/onCheckJoin " + nextIndex + " " + checkParam,
    on_error: "/onCheckJoin " + nextIndex + " " + checkParam
  });
} else {
  // All channels checked!
  var finalUnjoined = Bot.getProperty("verify_unjoined_" + user.telegramid, []);
  var mode = Bot.getProperty("verify_mode_" + user.telegramid, "manual");

  if (finalUnjoined.length === 0) {
    // 🟢 All Channels Verified Live!
    for (var q = 0; q < queue.length; q++) {
      markChannelJoined(queue[q].id, user.telegramid);
    }

    // Issue a 60-second one-time live verification token for file delivery
    Bot.setProperty("live_verified_" + user.telegramid, Date.now(), "integer");

    var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
    if (effectiveParam && effectiveParam !== "none") {
      Bot.setProperty("pending_file_" + user.telegramid, "", "string");
      Api.sendMessage({
        chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
        text: "🟢 <b>Membership Verified!</b>\n<code>———————————————————————</code>\n\nDelivering your requested file now...",
        parse_mode: "HTML"
      });
      if (effectiveParam.indexOf("batch_") === 0) {
        Bot.runCommand("/downloadBatch " + effectiveParam);
      } else {
        Bot.runCommand("/downloadDirect " + effectiveParam);
      }
    } else {
      if (mode === "manual") {
        Api.sendMessage({
          chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
          text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
          parse_mode: "HTML"
        });
      }
      Bot.runCommand("/showMenu");
    }
  } else {
    // 🔴 Missing or Left channels: revoke any token and block file delivery!
    Bot.setProperty("live_verified_" + user.telegramid, 0, "integer");
    if (checkParam && checkParam !== "none") {
      Bot.setProperty("pending_file_" + user.telegramid, checkParam, "string");
    }

    var targetChatId = (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid;
    var titleMsg = "";
    if (mode === "manual") {
      titleMsg = "⚠️ <b>Channel Membership Incomplete</b>\n<code>———————————————————————</code>\n\n" +
        "You have not joined (or have left) the required channel" + (finalUnjoined.length > 1 ? "s" : "") + " below.\n\n" +
        "👉 Please click <b>JOIN</b> below to join, then click <b>I Have Joined - Check Membership</b> to unlock your file:";
    } else {
      titleMsg = "📢 <b>Join Required Channel" + (finalUnjoined.length > 1 ? "s" : "") + "</b>\n<code>———————————————————————</code>\n\n" +
        "You must join our mandatory channel" + (finalUnjoined.length > 1 ? "s" : "") + " before you can access this file.\n\n" +
        "👉 Click <b>JOIN</b> below to join, then click <b>I Have Joined - Check Membership</b> to get your file immediately:";
    }

    var grid = [];
    var row = [];

    for (var i = 0; i < finalUnjoined.length; i++) {
      var uCh = finalUnjoined[i];
      var uLink = uCh.link || ("https://t.me/" + uCh.id.replace("@", ""));
      if (uLink.indexOf("http") !== 0) {
        uLink = "https://t.me/" + uLink.replace("@", "");
      }

      row.push({
        text: "JOIN",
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
      text: titleMsg,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: grid }
    });
  }
}
