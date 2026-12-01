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

var parts = params.trim().split(/\s+/);
var runId = parts[0];
var startIdx = parseInt(parts[1] || "0");

var meta = Bot.getProperty("v_meta_" + user.telegramid);
if (!meta || meta.runId !== runId || !Array.isArray(meta.queue)) return;

if (Bot.getProperty("v_done_" + runId)) return;

if (startIdx >= meta.count) return;

var nextWaveEnd = Math.min(startIdx + 3, meta.count);
meta.waveEnd = nextWaveEnd;
Bot.setProperty("v_meta_" + user.telegramid, meta, "json");

for (var idx = startIdx; idx < nextWaveEnd; idx++) {
  Api.getChatMember({
    chat_id: meta.queue[idx].id,
    user_id: user.telegramid,
    on_result: "/onCheckJoin " + runId + " " + idx,
    on_error: "/onCheckJoin " + runId + " " + idx
  });
}
