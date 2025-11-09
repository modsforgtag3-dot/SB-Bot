// -------------------------
// 0. Imports
// -------------------------
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs').promises;
const express = require('express');

// -------------------------
// 1. Environment Variables
// -------------------------
const token = process.env.BOT_TOKEN;       // Bot token from Discord Dev Portal
const clientId = process.env.CLIENT_ID;    // Bot client ID
const guildId = process.env.GUILD_ID || ''; // Optional: test server ID
const ownerId = process.env.OWNER_ID;      // Your Discord user ID (for owner-only commands)

// -------------------------
// 2. Initialize Discord client
// -------------------------
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

// -------------------------
// 3. Define commands
// -------------------------
const commands = [
  // /help command
  new SlashCommandBuilder()
    .setName('help')
    .setDescription('Shows the help message from help.json')
    .setDMPermission(true)
    .toJSON(),

  // /spam command (educational)
  new SlashCommandBuilder()
    .setName('spam')
    .setDescription('Educational demo: safely show what spam looks like (owner-only)')
    .setDMPermission(true)
    // required option first
    .addStringOption(opt =>
      opt.setName('message')
        .setDescription('The message to demonstrate with')
        .setRequired(true)
    )
    // optional channel
    .addChannelOption(opt =>
      opt.setName('channel')
        .setDescription('Channel to demonstrate in (optional)')
        .setRequired(false)
    )
    // optional count
    .addIntegerOption(opt =>
      opt.setName('count')
        .setDescription('How many demo messages (max 3)')
        .setMinValue(1)
        .setMaxValue(3)
        .setRequired(false)
    )
    .toJSON()
];

// -------------------------
// 4. Register commands
// -------------------------
const rest = new REST({ version: '10' }).setToken(token);

(async () => {
  try {
    console.log('Registering slash commands...');
    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
      console.log('✅ Guild commands registered!');
    } else {
      await rest.put(Routes.applicationCommands(clientId), { body: commands });
      console.log('✅ Global commands registered!');
    }
  } catch (err) {
    console.error('❌ Failed to register commands:', err);
  }
})();

// -------------------------
// 5. Bot ready event
// -------------------------
client.once('ready', () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

// -------------------------
// 6. Handle commands
// -------------------------
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isCommand()) return;
  console.log(`Received /${interaction.commandName} from ${interaction.user.tag}`);

  try {
    const { commandName } = interaction;

    // -----------------
    // /help command
    // -----------------
    if (commandName === 'help') {
      await interaction.deferReply({ ephemeral: true });
      let helpData;
      try {
        const raw = await fs.readFile('help.json', 'utf8');
        helpData = JSON.parse(raw);
      } catch {
        helpData = {
          commands: [
            { name: '/help', description: 'Shows all available commands' },
            { name: '/spam', description: 'Educational spam demo (owner only)' }
          ]
        };
      }

      const embed = new EmbedBuilder()
        .setTitle('📘 Help')
        .setDescription('Available commands:')
        .setColor(0x00ae86);

      helpData.commands.forEach(cmd => {
        embed.addFields({ name: cmd.name, value: cmd.description });
      });

      await interaction.editReply({ embeds: [embed] });
      return;
    }

    // -----------------
    // /spam command
    // -----------------
    if (commandName === 'spam') {
      await interaction.deferReply({ ephemeral: true });

      if (interaction.user.id !== ownerId) {
        await interaction.editReply('❌ You are not allowed to use this command.');
        return;
      }

      const messageText = interaction.options.getString('message');
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const count = Math.min(interaction.options.getInteger('count') || 1, 3);

      if (!targetChannel.isTextBased()) {
        await interaction.editReply('❌ Invalid channel type.');
        return;
      }

      for (let i = 0; i < count; i++) {
        await targetChannel.send(`📢 [Spam Demo #${i + 1}] ${messageText}`);
      }

      await interaction.editReply(`✅ Sent ${count} educational demo message(s) to ${targetChannel}.`);
      return;
    }

  } catch (error) {
    console.error('⚠️ Command error:', error);
    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply('❌ An unexpected error occurred.');
      } else {
        await interaction.reply({ content: '❌ An unexpected error occurred.', ephemeral: true });
      }
    } catch {
      console.error('Failed to send error reply.');
    }
  }
});

// -------------------------
// 7. Login the bot
// -------------------------
client.login(token);

// -------------------------
// 8. HTTP server to keep Railway awake
// -------------------------
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => res.send('Bot is running!'));

app.listen(PORT, () => console.log(`🌐 HTTP server running on port ${PORT}`));
