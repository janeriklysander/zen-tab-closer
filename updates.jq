# Turns the extension's manifest into the update file that Zen checks.
{
  addons: {
    (.browser_specific_settings.gecko.id): {
      updates: [
        {
          version: .version,
          update_link: "\($releases)/download/v\(.version)/zen-tab-closer.xpi"
        }
      ]
    }
  }
}
