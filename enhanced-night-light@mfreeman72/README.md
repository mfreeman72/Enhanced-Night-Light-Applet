# Enhanced Night Light

Enhanced Night Light is a Cinnamon applet forked from QRedshift by raphaelquintao. It controls Cinnamon's built-in Night Light instead of Redshift.

## Installation

Install **Enhanced Night Light** from Cinnamon's Applet manager (**System Settings > Applets**), or install it from Cinnamon Spices. Then add it to a panel.

On first run, the applet copies the current Night Light settings (enabled state, schedule mode, temperature, times, and coordinates) into its own settings. It does not change Night Light until you enable the applet.

## Remote location and privacy

**Remote Location** is enabled by default. When it is enabled, the applet sends a GET request to `https://geolocation-db.com/json/` at startup and when you click **Update Location**.

The request runs with `curl`. It sends no form data, query parameters, or account information. The service sees your IP address and returns approximate latitude and longitude for that address. The applet stores those coordinates in its settings and in Cinnamon's Night Light last-coordinates setting. Use these coordinates for automatic sunrise and sunset times.

You can turn off **Remote Location** and enter latitude and longitude manually. Remote Location needs the `curl` command. If `curl` is not installed, automatic location lookup does not work, but manual coordinates still work.

## Features

- Day and night enabled switches.
- Day and night color temperature sliders (1000–10000 K).
- Day and night brightness sliders, using Cinnamon's screen brightness when a controllable backlight is present.
- Manual night start and end times, or automatic sunrise and sunset times from latitude and longitude.
- Smooth transition with configurable duration.
- Panel label and tooltip with status, temperature, and brightness.
- Keyboard shortcuts and scroll actions for toggling, brightness, and temperature.
- Enable at startup, works on X11 and Wayland.
- Syncs with Night Light changes from other sources, such as Cinnamon's built-in Night Light applet.
- Symbolic or custom panel icon.

## Limitations

- **Gamma is not supported.** Cinnamon Night Light changes color temperature and schedule, but it cannot change gamma. Gamma controls are therefore not included.
- Night Light supports color temperatures from 1000 K to 10000 K. The applet drives Night Light's always-on mode with a computed temperature to emulate day and night temperatures and smooth transitions.
- The Night Light daemon ignores temperature changes of 10 K or less, so the applet changes temperature in 50 K steps.
- Brightness is available only when Cinnamon can control the screen backlight.
- Automatic sunrise and sunset times use the system time zone, the same as Cinnamon Night Light.

## License

Apache License 2.0. The license text is in `files/enhanced-night-light@mfreeman72/LICENSE.txt`. Based on QRedshift by raphaelquintao.
