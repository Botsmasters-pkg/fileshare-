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

if (!user || !params) return;

var parts = params.trim().split(/\s+/);
var runId = parts[0];
var index = parseInt(parts[1] || "0");

var meta = Bot.getProperty("v_meta_" + user.telegramid);
if (!meta || meta.runId !== runId || !Array.isArray(meta.queue) || !meta.queue[index]) {
  return;
}

var ch = meta.queue[index];

function hasJoinRequest(chObj, uId) {
  if (chObj.type === "public") return false;
  var rId = chObj.id ? chObj.id.toString() : "";
  var noPrefix = rId.replace(/^-100|^-/, "");
  return !!(Bot.getProperty("join_req_" + rId + "_" + uId) ||
            Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_" + rId.toLowerCase() + "_" + uId));
}

var status = (options && options.result && options.result.status) ? options.result.status : "";
var isMember = (status === "member" || status === "administrator" || status === "creator" || (status === "restricted" && options.result.is_member));
var isVerified = isMember || (status !== "kicked" && hasJoinRequest(ch, user.telegramid));

// Save atomic result for THIS channel index only (zero write contention)
Bot.setProperty("v_res_" + runId + "_" + index, isVerified ? "1" : "0", "string");

// Check if ALL parallel channel checks have finished
var missingList = [];
for (var k = 0; k < meta.count; k++) {
  var res = (k === index) ? (isVerified ? "1" : "0") : Bot.getProperty("v_res_" + runId + "_" + k);
  if (!res) {
    return; // Still waiting for remaining parallel channel checks
  }
  if (res === "0") {
    missingList.push(meta.queue[k]);
  }
}

// Single-completion lock for this runId
if (Bot.getProperty("v_done_" + runId)) return;
Bot.setProperty("v_done_" + runId, true, "boolean");

var checkParam = meta.param || "none";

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
      "👉 Click <b>JOIN</b> for each channel below, then click <b>I Have Joined - Check Membership</b>:",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: grid }
  });
  return;
}

// 🟢 ALL CHANNELS VERIFIED LIVE! Deliver file immediately
var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
if (effectiveParam && effectiveParam !== "none") {
  Bot.setProperty("pending_file_" + user.telegramid, "", "string");
  Bot.runCommand("/downloadDirect " + effectiveParam, { verified: true, runId: runId });
} else {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
    parse_mode: "HTML"
  });
  Bot.runCommand("/showMenu");
}
