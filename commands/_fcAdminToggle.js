/*CMD
  command: /fcAdminToggle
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

var current = (Bot.getProperty("enforce_admin_force_join") === true);
Bot.setProperty("enforce_admin_force_join", !current, "boolean");

if (request && request.id) {
  try {
    Api.answerCallbackQuery({
      callback_query_id: request.id,
      text: "Check Admin on Links: " + (!current ? "ON" : "OFF")
    });
  } catch (e) {}
}

Bot.runCommand("/fcList");
