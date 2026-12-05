/*CMD
  command: /autoOnCheckJoin
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

var parts = (params || "").trim().split(/\s+/);
var targetUid = parts[0] || "";
var index = parseInt(parts[1] || "0");
if (!targetUid) return;

var queue = Bot.getProperty("auto_queue_" + targetUid, []);
var ch = queue[index];
if (!ch) return;

function hasJoinReq(chObj, uId) {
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
var isVerified = isMember || (status !== "kicked" && hasJoinReq(ch, targetUid));

var missingList = Bot.getProperty("auto_missing_" + targetUid, []);
if (!Array.isArray(missingList)) missingList = [];

if (!isVerified) {
  var alreadyAdded = false;
  for (var m = 0; m < missingList.length; m++) {
    if (missingList[m] && missingList[m].id === ch.id) {
      alreadyAdded = true;
      break;
    }
  }
  if (!alreadyAdded) {
    missingList.push(ch);
    Bot.setProperty("auto_missing_" + targetUid, missingList, "json");
  }
}

var nextIndex = index + 1;
while (nextIndex < queue.length && hasJoinReq(queue[nextIndex], targetUid)) {
  nextIndex++;
}

if (nextIndex < queue.length) {
  if (nextIndex >= 2 && nextIndex % 2 === 0) {
    Bot.run({
      command: "/autoCheckResume " + targetUid + " " + nextIndex,
      run_after: 1
    });
    return;
  }
  Api.getChatMember({
    chat_id: queue[nextIndex].id,
    user_id: targetUid,
    on_result: "/autoOnCheckJoin " + targetUid + " " + nextIndex,
    on_error: "/autoOnCheckJoin " + targetUid + " " + nextIndex
  });
  return;
}

var fileParam = Bot.getProperty("auto_param_" + targetUid, "") || Bot.getProperty("pending_file_" + targetUid, "");
var promptMsgId = Bot.getProperty("pending_prompt_msg_" + targetUid, "");

if (missingList.length === 0) {
  if (fileParam && fileParam !== "none") {
    Bot.runCommand("/autoDeliver " + targetUid + " " + fileParam);
  }
  return;
}

// Still missing another channel: update the prompt message so only remaining missing channels show
if (promptMsgId && fileParam && fileParam !== "none") {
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
  if (row.length > 0) grid.push(row);
  grid.push([
    { text: "🔄 I Have Joined - Check Membership", callback_data: "/checkJoin " + fileParam, style: "primary" }
  ]);
  try {
    Api.editMessageText({
      chat_id: targetUid,
      message_id: parseInt(promptMsgId),
      text: "⚠️ <b>Channel Membership Incomplete</b>\n<code>———————————————————————</code>\n\n" +
        "You must join the remaining channel" + (missingList.length > 1 ? "s" : "") + " below to unlock your file.\n\n" +
        (hasReqCh ? "📩 <i>For Private Request channels, simply tap the button and send a Join Request — it verifies automatically without admin approval!</i>\n\n" : "") +
        "👉 Tap each button below (or join to auto-unlock):",
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: grid }
    });
  } catch (e) {}
}
