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

if (!user || !params) return;

var runId = params.trim().split(/\s+/)[0];

// Fast exit when parallel callbacks already completed (99.9% of runs)
if (Bot.getProperty("v_done_" + runId)) return;

var meta = Bot.getProperty("v_meta_" + user.telegramid);
if (!meta || meta.runId !== runId || !Array.isArray(meta.queue)) return;

var missingList = [];
for (var k = 0; k < meta.count; k++) {
  var res = Bot.getProperty("v_res_" + runId + "_" + k);
  // Fail safely: if any API callback still hasn't returned, treat that channel as unverified
  if (res !== "1") {
    missingList.push(meta.queue[k]);
  }
}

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
