const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const fs = require('fs');

let db = { elites: ["201552883690@s.whatsapp.net"], warns: {}, kickCount: 0, abadeyaCount: 0 };
if (fs.existsSync('./database.json')) { db = JSON.parse(fs.readFileSync('./database.json', 'utf-8')); }
function saveDB() { fs.writeFileSync('./database.json', JSON.stringify(db, null, 2)); }

async function startErenBot() {
    const { state, saveCreds } = await useMultiFileAuthState('eren_auth_session');
    const sock = makeWASocket({ auth: state, printQRInTerminal: true, logger: require('pino')({ level: 'silent' }) });
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error instanceof Boom) ? lastDisconnect.error.output.statusCode !== DisconnectReason.loggedOut : true;
            if (shouldReconnect) startErenBot();
        } else if (connection === 'open') { console.log('✅ Eren Bot Connected!'); }
    });

    sock.ev.on('messages.upsert', async (chatUpdate) => {
        try {
            const m = chatUpdate.messages[0];
            if (!m.message || m.key.fromMe) return;
            const from = m.key.remoteJid;
            const isGroup = from.endsWith('@g.us');
            const sender = m.key.participant || m.key.remoteJid;
            const body = m.message.conversation || (m.message.extendedTextMessage && m.message.extendedTextMessage.text) || '';

            if (isGroup && (m.message.contactMessage || m.message.contactsArrayMessage)) {
                await sock.sendMessage(from, { delete: m.key });
                await sock.groupParticipantsUpdate(from, [sender], "remove");
                await sock.sendMessage(from, { text: "*╼֪⃟♦تم الانقاذ ❄*" });
                return;
            }

            if (!body.startsWith('.')) return;
            const args = body.trim().split(/ +/).slice(1);
            const command = body.split(' ')[0].toLowerCase();
            const isElite = db.elites.includes(sender) || sender.includes('201552883690');

            if (command === '.بوت') {
                await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                let eliteMentions = db.elites.map(v => `@${v.split('@')[0]}`);
                let botText = `*╼֪⃟♦ 𝑬𝒓𝒆𝒏 𝑩𝒐𝒕*\n*╼֪⃟♦ عدد الاوامر 〘12〙*\n*╼֪⃟♦ النخبه ⬐◜*\n${eliteMentions.join('\n')}`;
                await sock.sendMessage(from, { text: botText, mentions: db.elites });
                return;
            }
            if (command === '.اوامر') {
                await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                let menu = `*┇ قائمة أوامر Eren Bot 紫❄┇*\n\n• .بوت\n• .اوامر\n• .منشن\n• .اعدام @\n• .حذف\n• .رفع @\n• .خلع @\n• .انذار @\n• .قفل\n• .فتح\n• .نخبه @\n• .وصف [النص]\n• .قوانين سايلنس\n• .قوانين مشرفين سايلنس`;
                await sock.sendMessage(from, { text: menu });
                return;
            }
            if (!isElite) {
                await sock.sendMessage(from, { text: "*╼֪⃟♦ هذا الامر للنخبه فقط ❗*\n*╼֪⃟❄ الزم حدودك يا عضو يا بائس*" });
                return;
            }

            const mentioned = m.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
            const target = mentioned[0] || (m.message?.extendedTextMessage?.contextInfo?.participant);

            switch (command) {
                case '.منشن':
                    if (!isGroup) return;
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    const groupInfo = await sock.groupMetadata(from);
                    const allMembers = groupInfo.participants.map(p => p.id);
                    await sock.sendMessage(from, { text: "╼֪⃟♦ ¦  𝑬𝒓𝒆𝒏 𝑰𝒔 𝑯𝒆𝒓𝒆 ¦↜¦", mentions: allMembers });
                    break;
                case '.اعدام':
                    if (!isGroup) return;
                    if (!target) return sock.sendMessage(from, { text: "منشن العضو!" });
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    await sock.groupParticipantsUpdate(from, [target], "remove");
                    db.kickCount++; saveDB();
                    await sock.sendMessage(from, { text: `*◞╼֪⃟♦تم طرد العضو بنجاح◜*\n*◞╼֪⃟❄اجمالي الطرد ⬐◜*\n*〘${db.kickCount}〙*` });
                    break;
                case '.حذف':
                    if (!isGroup) return;
                    const quotedKey = m.message?.extendedTextMessage?.contextInfo?.stanzaId;
                    if (!quotedKey) return sock.sendMessage(from, { text: "رد على الرسالة لحذفها!" });
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: quotedKey, participant: m.message.extendedTextMessage.contextInfo.participant } });
                    await sock.sendMessage(from, { text: "*◞╼֪⃟♦ تم حذف الرساله بنجاح◜*" });
                    break;
                case '.رفع':
                    if (!isGroup) return;
                    if (!target) return sock.sendMessage(from, { text: "منشن العضو!" });
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    await sock.groupParticipantsUpdate(from, [target], "promote");
                    await sock.sendMessage(from, { text: "*◞╼֪⃟♦تم رفع العضو بنجاح◜*\n*╼֪⃟🕸 اصبح العضو الآن مشرفا*" });
                    break;
                case '.خلع':
                    if (!isGroup) return;
                    if (!target) return sock.sendMessage(from, { text: "منشن العضو!" });
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    await sock.groupParticipantsUpdate(from, [target], "demote");
                    await sock.sendMessage(from, { text: "*◞╼֪⃟♦تم الخلع بنجاح ◜*\n*╼֪⃟🍃 العضو لم يعد مشرفا*" });
                    break;
                case '.انذار':
                    if (!isGroup) return;
                    if (!target) return sock.sendMessage(from, { text: "منشن العضو!" });
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    if (!db.warns[target]) db.warns[target] = 0;
                    db.warns[target]++; saveDB();
                    await sock.sendMessage(from, { text: `*◞╼֪⃟♦تم اعطاء انذار الي العضو◜*\n*╼֪⃟🪻عدد الانذارات ⬐◜*\n*〘${db.warns[target]}〙*` });
                    break;
                case '.قفل':
                    if (!isGroup) return;
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    await sock.groupSettingUpdate(from, 'announcement');
                    await sock.sendMessage(from, { text: "*◞╼֪⃟♦تم قفل الشات◜*\n*╼֪⃟❄ يمكن فقط للمشرفين التحدث*" });
                    break;
                case '.فتح':
                    if (!isGroup) return;
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    await sock.groupSettingUpdate(from, 'not_announcement');
                    await sock.sendMessage(from, { text: "*◞╼֪⃟♦ تم فتح الشات ◜*\n*╼֪⃟❄ يمكن الآن لمجيع الاعضاء التحدث*" });
                    break;
                case '.نخبه':
                    if (!target) return sock.sendMessage(from, { text: "منشن العضو!" });
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    if (!db.elites.includes(target)) { db.elites.push(target); saveDB(); }
                    await sock.sendMessage(from, { text: `*╼֪⃟♦ تم رفع العضو الي نخبه*\n*╼֪⃟ ❄ عدد النخبه ⬐◜*\n*〘${db.elites.length}〙*` });
                    break;
                case '.وصف':
                    if (!isGroup) return;
                    const newDesc = args.join(' ');
                    if (!newDesc) return sock.sendMessage(from, { text: "اكتب الوصف!" });
                    await sock.groupUpdateDescription(from, newDesc);
                    break;
                case '.اباده':
                    if (!isGroup) return;
                    await sock.sendMessage(from, { react: { text: '♦', key: m.key } });
                    const groupMetadata = await sock.groupMetadata(from);
                    const toKick = groupMetadata.participants.filter(p => !p.admin && !p.id.includes('201552883690')).map(p => p.id);
                    for (let id of toKick) {
                        await sock.groupParticipantsUpdate(from, [id], "remove");
                        await new Promise(res => setTimeout(res, 1000));
                    }
                    db.abadeyaCount++; saveDB();
                    await sock.sendMessage(from, { text: `*◞╼֪⃟♦تمت الاباده بنجاح◜*\n*╼֪⃟⛰️ عدد مرات الاباده ⬐◜*\n*〘${db.abadeyaCount}〙*` });
                    break;
                case '.قوانين':
                    if (args[0] === 'سايلنس') {
                        await sock.sendMessage(from, { react: { text: '❄', key: m.key } });
                        let q = `*┇قـوانـيـن مـمـلـكـة ســايلـنـس❄紫┇*\n\n*『المخالفات (الانــذارات)』*\n1: ارسال ثلاث ملصقات متكررة\n2: 6 رسائل متتالية دون فائدة\n5: ممنوع التشفير والسبام\n6: ممنوع مواضيع الهنتاي والايتشي\n7: ممنوع العنصرية\n8: ممنوع الإساءة للأديان أو الدول\n9: ممنوع الاعتراض على المشرفين علناً\n10: ممنوع طلب اشراف\n11: ممنوع الكلمات المسيئة\n12: فويس للبنات ممنوع والاصوات العالية\n13: ممنوع مواضيع الحب والارتباط\n14: ممنوع الصور المخلة\n\n~*⊱───═⪨༻【❄】༺⪩═───⊰*~\n*『اسباب الطرد المؤقت 🕐』*\n1: الاتصال بالنقابات\n2: حرق مانجا او انمي\n3: ايموجيات مخلة بين الجنسين\n4: رموز ممنوعة (🏳️‍🌈🖕)\n5: السب والشتم\n6: الاحتكاك المباشر\n7: دخول خاص للبنات دون إذن\n\n*تــحــذيــر!!!! : طردين متتاليين = طرد دائم!*\n\n~*⊱───═⪨༻【❄】༺⪩═───⊰*~\n*『قوانــين الطــرد المؤبد!!』*\n1: التواجد بمملكة أخرى\n2: نشر روابط جروبات\n3: مقاطع وكلام +18\n4: تهديد الأعضاء\n5: الإساءة المباشرة\n\n*مع تحية ادارة ســايـلنــس紫❄*`;
                        await sock.sendMessage(from, { text: q });
                    }
                    if (args.join(' ') === 'مشرفين سايلنس') {
                        await sock.sendMessage(from, { react: { text: '❄', key: m.key } });
                        let qA = `*┇قـوانـيـن مـشـࢪفـيـن ســايلـنس ❄雪┇*\n\n¹- ممنوع التواجد بمملكة ثانية مشرفاً أو عضواً.\n²- ممنوع دخول نقابتين.\n³- ممنوع الإشراف لمن هم تحت رتبة نواب الادميرال.\n⁴- ممنوع نشر الروابط نهائياً.\n⁵- يمنع استخدام الصلاحيات لأغراض شخصية (طرد/قفل).\n\n*￤⇡ 𝑺.𝑳.𝑵  雪 ˹❄˼ ســايلـنس ⇡￤*`;
                        await sock.sendMessage(from, { text: qA });
                    }
                    break;
            }
        } catch (err) { console.log(err); }
    });
}
startErenBot();

