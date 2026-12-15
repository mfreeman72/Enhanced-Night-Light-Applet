// Schedule and solar calculation helpers for Enhanced Night Light.
//
// The sunrise/sunset calculation is ported from Cinnamon's night light
// implementation (cinnamon-settings-daemon plugins/color/csd-night-light-common.c,
// which uses the NOAA solar calculation formulas). Keeping the same calculation
// makes the automatic schedule match Cinnamon Night Light.

function lerp(if_t_zero, if_t_one, t) {
    return (if_t_zero + (if_t_one - if_t_zero) * t);
}

function clampTemperature(temp) {
    temp = Math.round(Number(temp));
    if (!isFinite(temp)) return 6500;
    return Math.max(1000, Math.min(10000, temp));
}

function fracToHMS(frac) {
    if (!isFinite(frac)) return { h: 0, m: 0, s: 0 };
    let f = Number(frac) % 24;
    if (f < 0) f += 24;
    let totalMinutes = Math.round(f * 60) % 1440;
    let h = Math.floor(totalMinutes / 60);
    let m = totalMinutes % 60;
    if (h === 24) h = 0;
    return { h: h, m: m, s: 0 };
}

function normalizeDegrees(deg) {
    let value = deg % 360;
    if (value < 0) value += 360;
    return value;
}

/**
 * Calculate local sunrise and sunset as fractional hours for the day of `date`.
 * Returns null for invalid coordinates or when the sun does not rise/set
 * (polar day or polar night).
 */
function getSunriseSunset(date, latitude, longitude) {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!isFinite(lat) || !isFinite(lon)) return null;
    if (lat > 90 || lat < -90 || lon > 180 || lon < -180) return null;

    const deg2rad = function (degrees) {
        return (Math.PI * degrees) / 180;
    };
    const rad2deg = function (radians) {
        return radians * (180 / Math.PI);
    };

    // Timezone offset in hours (east of UTC is positive).
    const tzOffset = -date.getTimezoneOffset() / 60;

    const dtZeroMs = Date.UTC(1900, 0, 1, 0, 0, 0);
    const ts = (date.getTime() - dtZeroMs) / 1000;
    const dateAsNumber = ts / 86400 + 2;
    const julianDay = dateAsNumber + 2415018.5 - tzOffset / 24;
    const julianCentury = (julianDay - 2451545) / 36525;

    const geomMeanLongSun = normalizeDegrees(280.46646 + julianCentury *
        (36000.76983 + julianCentury * 0.0003032));
    const geomMeanAnomSun = 357.52911 + julianCentury *
        (35999.05029 - 0.0001537 * julianCentury);
    const eccentEarthOrbit = 0.016708634 - julianCentury *
        (0.000042037 + 0.0000001267 * julianCentury);
    const sunEqOfCtr = Math.sin(deg2rad(geomMeanAnomSun)) *
        (1.914602 - julianCentury * (0.004817 + 0.000014 * julianCentury)) +
        Math.sin(deg2rad(2 * geomMeanAnomSun)) * (0.019993 - 0.000101 * julianCentury) +
        Math.sin(deg2rad(3 * geomMeanAnomSun)) * 0.000289;
    const sunTrueLong = geomMeanLongSun + sunEqOfCtr;
    const sunAppLong = sunTrueLong - 0.00569 - 0.00478 *
        Math.sin(deg2rad(125.04 - 1934.136 * julianCentury));
    const meanObliqEcliptic = 23 + (26 + ((21.448 - julianCentury *
        (46.815 + julianCentury * (0.00059 - julianCentury * 0.001813)))) / 60) / 60;
    const obliqCorr = meanObliqEcliptic + 0.00256 *
        Math.cos(deg2rad(125.04 - 1934.136 * julianCentury));
    const sunDeclin = rad2deg(Math.asin(Math.sin(deg2rad(obliqCorr)) *
        Math.sin(deg2rad(sunAppLong))));
    const varY = Math.tan(deg2rad(obliqCorr / 2)) * Math.tan(deg2rad(obliqCorr / 2));
    const eqOfTime = 4 * rad2deg(varY * Math.sin(2 * deg2rad(geomMeanLongSun)) -
        2 * eccentEarthOrbit * Math.sin(deg2rad(geomMeanAnomSun)) +
        4 * eccentEarthOrbit * varY * Math.sin(deg2rad(geomMeanAnomSun)) *
            Math.cos(2 * deg2rad(geomMeanLongSun)) -
        0.5 * varY * varY * Math.sin(4 * deg2rad(geomMeanLongSun)) -
        1.25 * eccentEarthOrbit * eccentEarthOrbit * Math.sin(2 * deg2rad(geomMeanAnomSun)));

    const cosHa = Math.cos(deg2rad(90.833)) /
        (Math.cos(deg2rad(lat)) * Math.cos(deg2rad(sunDeclin))) -
        Math.tan(deg2rad(lat)) * Math.tan(deg2rad(sunDeclin));
    if (!isFinite(cosHa) || cosHa < -1 || cosHa > 1) return null;

    const haSunrise = rad2deg(Math.acos(cosHa));
    const solarNoon = (720 - 4 * lon - eqOfTime + tzOffset * 60) / 1440;
    const sunrise = (solarNoon - haSunrise * 4 / 1440) * 24;
    const sunset = (solarNoon + haSunrise * 4 / 1440) * 24;
    if (!isFinite(sunrise) || !isFinite(sunset)) return null;
    return { sunrise: sunrise, sunset: sunset };
}

/**
 * Emulate QRedshift's period check.
 * start and end are { h, m, s } objects for today.
 * Returns { period, is_night, percent } with period one of:
 *   'day', 'night', 'transition_to_day', 'transition_to_night'
 */
function checkPeriod(now, start, end, transitionDuration, smoothTransition) {
    const year = now.getFullYear();
    const month = now.getMonth();
    const day = now.getDate();
    const date_s = new Date(year, month, day, start.h || 0, start.m || 0, start.s || 0, 0);
    const date_e = new Date(year, month, day, end.h || 0, end.m || 0, end.s || 0, 0);
    const durationMs = Math.max(0, Number(transitionDuration) || 0) * 60000;
    const date_st = new Date(date_s.getTime() + durationMs);
    const date_et = new Date(date_e.getTime() + durationMs);

    let night;
    if (date_s <= date_e) {
        night = now >= date_s && now <= date_e;
    } else if (date_s > date_e && now >= date_s) {
        night = true;
    } else {
        night = now < date_e;
    }

    let percent = 0;
    let period;
    if (smoothTransition) {
        let reference = night ? date_s : date_e;
        let fraction = durationMs > 0 ?
            (now.getTime() - reference.getTime()) / durationMs : (night ? 0 : 1);
        percent = 1 - fraction;
        if (percent > 1.0) percent = 0;
        else if (percent < 0) percent = 0;

        if (night) {
            period = (percent > 0 && percent < 1) ? 'transition_to_night' : 'night';
        } else {
            period = (percent > 0 && percent < 1) ? 'transition_to_day' : 'day';
        }
    } else {
        period = night ? 'night' : 'day';
    }

    return { period: period, is_night: night, percent: percent };
}

/**
 * Compute the target color temperature for a given time.
 * opts: { enabledNight, dayTemp, nightTemp, smoothTransition, transitionDuration }
 */
function getTargetTemperature(now, opts, start, end) {
    const dayTemp = clampTemperature(opts.dayTemp);
    const nightTemp = clampTemperature(opts.nightTemp);
    if (!opts.enabledNight) {
        return { temperature: dayTemp, is_night: false, period: 'always', percent: 0 };
    }

    const prd = checkPeriod(now, start, end, opts.transitionDuration, opts.smoothTransition);
    let temperature;
    if (opts.smoothTransition) {
        temperature = prd.is_night ?
            lerp(nightTemp, dayTemp, prd.percent) :
            lerp(dayTemp, nightTemp, prd.percent);
    } else {
        temperature = prd.is_night ? nightTemp : dayTemp;
    }
    temperature = clampTemperature(temperature);
    return {
        temperature: temperature,
        is_night: prd.is_night,
        period: prd.period,
        percent: prd.percent
    };
}

module.exports = {
    lerp: lerp,
    clampTemperature: clampTemperature,
    fracToHMS: fracToHMS,
    getSunriseSunset: getSunriseSunset,
    checkPeriod: checkPeriod,
    getTargetTemperature: getTargetTemperature
};
