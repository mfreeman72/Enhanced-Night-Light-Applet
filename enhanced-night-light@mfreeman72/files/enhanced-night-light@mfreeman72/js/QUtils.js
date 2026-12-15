/*
 * Enhanced Night Light
 * Based on QRedshift (https://github.com/raphaelquintao/QRedshiftCinnamon),
 * Copyright 2019 Raphael Quintão, licensed under the Apache License, Version 2.0.
 * This file was changed from QRedshift for Enhanced Night Light.
 * Modifications Copyright 2026 Michael Freeman (mfreeman72).
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

const Cairo = imports.cairo;
const Clutter = imports.gi.Clutter;
const Signals = imports.signals;
const St = imports.gi.St;
const Atk = imports.gi.Atk;
const Gio = imports.gi.Gio;
const ByteArray = imports.byteArray;
const Util = imports.misc.util;
const PopupMenu = imports.ui.popupMenu;

/** @exports QUtils.byte_array_to_string */
function byte_array_to_string(data) {
    if (ByteArray.hasOwnProperty("toString")) {
        return "" + ByteArray.toString(data);
    }
    return "" + data;
}

/** @exports QUtils.show_notification */
function show_notification(title, message, icon_name) {
    if (!global.enhancedNightLight_gio_application) {
        global.enhancedNightLight_gio_application = new Gio.Application({application_id: "org.mfreeman72.EnhancedNightLight"});
        global.enhancedNightLight_gio_application.register(null);
    }
    let not = new Gio.Notification();
    not.set_title(title);
    not.set_body(message);
    not.set_icon(new Gio.ThemedIcon({name: icon_name}));
    global.enhancedNightLight_gio_application.send_notification(null, not);
}

/** @exports QUtils.show_warning_notification */
function show_warning_notification(message) {
    show_notification('Enhanced Night Light', message, 'dialog-warning');
}


/** @exports QUtils.qLOG */
function qLOG(msg, ...data) {
    if (!global.ENHANCED_NIGHT_LIGHT_DEBUG) return;
    let str = data.length > 0 ?
        `\n${msg}: ${data.map(value => formatLogArgument(value)).join(', ')}` :
        JSON.stringify(msg, null, 4);
    global.logWarning(str);

    function formatLogArgument(arg = '', recursion = 0, depth = 4) {
        const GObject = imports.gi.GObject;
        // Make sure falsey values are clearly indicated.
        if (arg === null) {
            arg = 'null';
        } else if (arg === undefined) {
            arg = 'undefined';
            // Ensure strings are distinguishable.
        } else if (typeof arg === 'string' && recursion > 0) {
            arg = '\'' + arg + '\'';
        } else if (['boolean', 'number'].includes(typeof arg)) {
            arg = '' + arg;
        }
        // Check if we reached the depth threshold
        if (recursion + 1 > depth) {
            try {
                arg = JSON.stringify(arg);
            } catch (e) {
                arg = byte_array_to_string(arg);
            }
            return arg;
        }
        let isGObject = arg instanceof GObject.Object;
        
        let space = '';
        for (let i = 0; i < recursion + 1; i++) {
            space += '    ';
        }
        if (typeof arg === 'object') {
            let isArray = Array.isArray(arg);
            let brackets = isArray ? ['[', ']'] : ['{', '}'];
            if (isGObject) {
                arg = Util.getGObjectPropertyValues(arg);
                if (Object.keys(arg).length === 0) {
                    return byte_array_to_string(arg);
                }
            }
            let array = isArray ? arg : Object.keys(arg);
            // Add beginning bracket with indentation
            let string = brackets[0] + (recursion + 1 > depth ? '' : '\n');
            for (let j = 0, len = array.length; j < len; j++) {
                if (isArray) {
                    string += space + formatLogArgument(arg[j], recursion + 1, depth) + ',\n';
                } else {
                    string += space + array[j] + ': ' + formatLogArgument(arg[array[j]], recursion + 1, depth) + ',\n';
                }
            }
            // Remove one level of indentation and add the closing bracket.
            space = space.substr(4, space.length);
            arg = string + space + brackets[1];
            // Functions, numbers, etc.
        } else if (typeof arg === 'function') {
            let array = arg.toString().split('\n');
            for (let i = 0; i < array.length; i++) {
                if (i === 0) continue;
                array[i] = space + array[i];
            }
            arg = array.join('\n');
        } else if (typeof arg !== 'string' || isGObject) {
            arg = byte_array_to_string(arg);
        }
        return arg;
    }
    
    
}


/** @exports QUtils.QIcon */
class QIcon {
    static get FULLCOLOR() { return St.IconType.FULLCOLOR;}
    
    static get SYMBOLIC() { return St.IconType.SYMBOLIC;}
    
    constructor({
        style_class = null, icon_name = null, icon_path = null, icon_size = 32, icon_type = null,
        reactive = false, activate = false, hover = true, can_focus = true, focusOnHover = true
    } = {}) {
        
        
        this._stIcon = new St.Icon({
            style_class, icon_name, icon_type, icon_size,
            reactive, hover, can_focus, track_hover: true
        });
        
        this.active = false;
        this.focusOnHover = focusOnHover;
        
        
        if (icon_path != null) this.iconPath = icon_path;
        
        
        
        if (activate) {
            this._stIcon.connect('button-release-event', (actor, event) => {
                let button = event.get_button();
                if (button == 1) this.activate(event, false);
                if (button == 3) this.emit('right-click', event, false);
            });
        }
        
        if (reactive && hover) {
            this._stIcon.connect('notify::hover', (actor) => {
                this.setActive(actor.hover);
            });
        }
        if (reactive) {
            this._stIcon.connect('key-focus-in', (actor) => {this.setActive(true);});
            this._stIcon.connect('key-focus-out', (actor) => {this.setActive(false);});
        }
    }
    
    
    set iconPath(icon_path) {
        try {
            let file = Gio.file_new_for_path(icon_path);
            let ficon = new Gio.FileIcon({file: file});
            this._stIcon.set_gicon(ficon);
        } catch (e) {
            global.log(e);
        }
    }
    
    get actor() { return this._stIcon; }

    add_style_class_name(class_name) { this._stIcon.add_style_class_name(class_name); }
    
    // Events
    
    setActive(active) {
        if (active != this.active) {
            this.active = active;
            this._stIcon.change_style_pseudo_class('active', active);
            if (this.focusOnHover && this.active) this._stIcon.grab_key_focus();
            this.emit('active-changed', active);
        }
    }
    
    activate(event, keepMenu) {
        this.emit('activate', event, keepMenu);
    }
}

Signals.addSignalMethods(QIcon.prototype);




/* @exports QUtils.QPopupItem */
class QPopupItem extends PopupMenu.PopupBaseMenuItem {
    constructor({
        reactive = true, activate = false, sensitive = true,
        hover = true, focusOnHover = true, style_class = null,
        replace_class = false
    } = {}) {
        super({reactive, activate, sensitive, hover, focusOnHover, style_class});
        
        if (style_class && replace_class) this.actor.style_class = style_class;
        
    }
}


/** @exports QUtils.QPopupHeader */
class QPopupHeader extends QPopupItem {
    constructor({label = '', sub_label = '', status = '', iconPath, iconName = 'quintao', iconSize = 32}) {
        super({reactive: false});
        this._icon = iconPath ?
            new QIcon({icon_size: iconSize, icon_path: iconPath}) :
            new QIcon({icon_size: iconSize, icon_name: iconName});
        
        this._label = new St.Label({text: label});
        this._label.add_style_class_name('q-text-bigger');
        this._label.add_style_class_name('q-text-bold');
        
        this._sub_label = new St.Label({text: sub_label});
        this._sub_label.add_style_class_name('q-text-smaller');
        
        this._status_text = new St.Label({text: status});
        this._status_text.add_style_class_name('q-text-smaller');
        this._status_text.add_style_class_name('q-header-status');
        
        this._set_actors();
    }
    
    _set_actors() {
        this.addActor(this._icon.actor, {span: 0, expand: false});
        this.addActor(this._label, {span: 0, expand: false});
        this.addActor(this._sub_label, {span: 0, expand: false});
        this.addActor(this._status_text, {span: -1, expand: false, align: St.Align.END});
    }
    
    
    setStatus(text = '') {
        this._status_text.set_text(text);
    }
}


/** @exports QUtils.QPopupIconBar */
class QPopupIconBar extends QPopupItem {
    constructor() {
        super({reactive: false, activate: false, hover: false, style_class: 'q-icon-bar'});
        
        
        this.contentLeft = new QPopupItem({
            style_class: 'q-icon-bar-holder',
            replace_class: true,
            reactive: false, activate: false, hover: false
        });
        this.addActor(this.contentLeft.actor, {span: 0, expand: false});
        
        
        this.contentRight = new QPopupItem({
            style_class: 'q-icon-bar-holder',
            replace_class: true,
            reactive: false, activate: false, hover: false
        });
        this.addActor(this.contentRight.actor, {span: -1, expand: false, align: St.Align.END});
    }
    
    addOnLeft(item) {
        this.contentLeft.addActor(item.actor,
            {span: 0, expand: false});
    }
    
    addOnRight(item) {
        this.contentRight.addActor(item.actor,
            {span: 0, expand: false});
    }
}


/** @exports QUtils.QPopupSlider */
class QPopupSlider extends QPopupItem {
    constructor({label = '', unit = '', value = 0, min = 0, max = 1, step = 0.1} = {}) {
        super({reactive: true});
        
        this._dragging = false;
        this.MIN = min;
        this.MAX = max;
        this.STEP = step;
        this.unit = unit;
        
        if (isNaN(value)) throw TypeError('The bar level value must be a number');
        this._value = Math.max(Math.min(value, this.MAX), this.MIN);
        
        this.label = new St.Label({text: label, styleClass: 'qpopup-slider-label'});
        if (label) this.addActor(this.label, {span: 0, expand: false});
        
        this.slider = new St.DrawingArea({
            styleClass: 'qpopup-slider',
            can_focus: true,
            hover: true,
            reactive: false,
            accessible_role: Atk.Role.MENU_ITEM
        });
        this.addActor(this.slider, {span: 1, expand: true});
        this.slider.connect('repaint', this._sliderRepaint.bind(this));
        this.actor.connect('button-press-event', this._onButtonPress.bind(this));
        this.actor.connect('scroll-event', this._onScrollEvent.bind(this));
        this.actor.connect('key-press-event', this._onKeyPressEvent.bind(this));
        
        
        this.infoText = new St.Label({text: this._formatValue(this._value), styleClass: 'qpopup-slider-info'});
        this.addActor(this.infoText, {span: -1, expand: false, align: St.Align.END});
    }
    
    _formatValue(value) {
        if (Number.isInteger(this.STEP)) return Math.round(value) + this.unit;
        return value.toFixed(2) + this.unit;
    }
    
    _updateInfoText() {
        if (this.infoText) this.infoText.set_text(this._formatValue(this._value));
    }
    
    setValue(value) {
        if (isNaN(value)) throw TypeError('The slider value must be a number');
        if (Number.isInteger(this.STEP)) value = Math.round(value);
        this._value = Math.max(Math.min(value, this.MAX), this.MIN);
        this._updateInfoText();
        this.slider.queue_repaint();
    }
    
    _setValueEmit(value) {
        value = Number(value);
        if (!isFinite(value)) return;
        if (Number.isInteger(this.STEP)) value = Math.round(value);
        this._value = Math.max(Math.min(value, this.MAX), this.MIN);
        
        this._updateInfoText();
        this.slider.queue_repaint();
        this.emit('value-changed', this._value);
    }
    
    _onButtonPress(actor, event) {
        let button = event.get_button();
        
        if (button == 1) {
            this._startDragging(actor, event);
        } else if (button == 3) {
            this.emit('right-click');
        }
    }
    
    _sliderRepaint(area) {
        let cr = area.get_context();
        let themeNode = area.get_theme_node();
        let [width, height] = area.get_surface_size();
        
        let handleRadius = themeNode.get_length('-slider-handle-radius');
        
        let sliderHeight = themeNode.get_length('-slider-height');
        
        let sliderBorderWidth = themeNode.get_length('-slider-border-width');
        let sliderBorderRadius = Math.min(width, sliderHeight) / 2;
        
        let sliderBorderColor = themeNode.get_color('-slider-border-color');
        let sliderActiveBorderColor = themeNode.get_color('-slider-active-border-color');
        
        let startColor = themeNode.get_color('-gradient-start');
        let endColor = themeNode.get_color('-gradient-end');
        
        let fgColor = themeNode.get_foreground_color();
        let sliderColor = fgColor.copy();
        let sliderActiveColor = fgColor.copy();
        sliderColor.alpha *= 0.2;
        sliderActiveColor.alpha *= 0.4;
        
        const TAU = Math.PI * 2;
        
        let range = this.MAX - this.MIN;
        let fraction = range > 0 ? (this._value - this.MIN) / range : 0;
        fraction = Math.max(0, Math.min(1, fraction));
        let handleX = handleRadius + (width - 2 * handleRadius) * fraction;
        
        
        let pat = new Cairo.LinearGradient(0.0, 0.0, width * 1.2, 0);
        pat.addColorStopRGBA(0, startColor.red / 255, startColor.green / 255, startColor.blue / 255, 1);
        pat.addColorStopRGBA(1, endColor.red / 255, endColor.green / 255, endColor.blue / 255, endColor.alpha / 255);
        
        
        cr.arc(sliderBorderRadius + sliderBorderWidth, height / 2, sliderBorderRadius, TAU * 1 / 4, TAU * 3 / 4);
        cr.lineTo(handleX, (height - sliderHeight) / 2);
        cr.lineTo(handleX, (height + sliderHeight) / 2);
        cr.lineTo(sliderBorderRadius + sliderBorderWidth, (height + sliderHeight) / 2);
        if (this.unit == 'K') cr.setSource(pat);
        else Clutter.cairo_set_source_color(cr, sliderActiveColor);
        
        cr.fillPreserve();
        Clutter.cairo_set_source_color(cr, sliderActiveBorderColor);
        cr.setLineWidth(sliderBorderWidth);
        cr.stroke();
        
        cr.arc(width - sliderBorderRadius - sliderBorderWidth, height / 2, sliderBorderRadius, TAU * 3 / 4, TAU * 1 / 4);
        cr.lineTo(handleX, (height + sliderHeight) / 2);
        cr.lineTo(handleX, (height - sliderHeight) / 2);
        cr.lineTo(width - sliderBorderRadius - sliderBorderWidth, (height - sliderHeight) / 2);
        if (this.unit == 'K') cr.setSource(pat);
        else Clutter.cairo_set_source_color(cr, sliderColor);
        
        cr.fillPreserve();
        Clutter.cairo_set_source_color(cr, sliderBorderColor);
        cr.setLineWidth(sliderBorderWidth);
        cr.stroke();
        
        let handleY = height / 2;
        
        let color = themeNode.get_foreground_color();
        Clutter.cairo_set_source_color(cr, color);
        cr.arc(handleX, handleY, handleRadius, 0, TAU);
        cr.fill();
        cr.$dispose();
    }
    
    _startDragging(actor, event) {
        if (this._dragging) // don't allow two drags at the same time
            return;
        
        this.emit('drag-begin');
        this._dragging = true;
        
        
        event.get_device().grab(this.slider);
        this._signals.connect(this.slider, 'button-release-event', this._endDragging.bind(this));
        this._signals.connect(this.slider, 'motion-event', this._motionEvent.bind(this));
        
        let absX, absY;
        [absX, absY] = event.get_coords();
        this._moveHandle(absX, absY);
    }
    
    _endDragging(actor, event) {
        if (this._dragging) {
            this._signals.disconnect('button-release-event', this.slider);
            this._signals.disconnect('motion-event', this.slider);
            
            event.get_device().ungrab(this.slider);
            this._dragging = false;
            
            this.emit('drag-end');
        }
        return Clutter.EVENT_STOP;
    }
    
    _motionEvent(actor, event) {
        let absX, absY;
        [absX, absY] = event.get_coords();
        this._moveHandle(absX, absY);
        return Clutter.EVENT_STOP;
    }
    
    _moveHandle(absX, absY) {
        let relX, relY, sliderX, sliderY;
        [sliderX, sliderY] = this.slider.get_transformed_position();
        relX = absX - sliderX;
        relY = absY - sliderY;
        
        let width = this.slider.width;
        let handleRadius = this.slider.get_theme_node().get_length('-slider-handle-radius');
        
        let fraction;
        if (relX <= handleRadius) fraction = 0;
        else if (relX >= width - handleRadius) fraction = 1;
        else fraction = (relX - handleRadius) / (width - 2 * handleRadius);
        
        let newvalue = this.MIN + fraction * (this.MAX - this.MIN);
        if (this.STEP > 0) newvalue = this.MIN + Math.round((newvalue - this.MIN) / this.STEP) * this.STEP;
        
        this._setValueEmit(newvalue);
    }
    
    
    _onScrollEvent(actor, event) {
        let direction = event.get_scroll_direction();
        let newvalue = this._value;
        if (direction == Clutter.ScrollDirection.DOWN) {
            newvalue -= this.STEP;
        } else if (direction == Clutter.ScrollDirection.UP) {
            newvalue += this.STEP;
        } else {
            return;
        }
        this._setValueEmit(newvalue);
    }
    
    _onKeyPressEvent(actor, event) {
        let key = event.get_key_symbol();
        
        if (key == Clutter.KEY_Right || key == Clutter.KEY_Left) {
            let delta = key == Clutter.KEY_Right ? this.STEP : -this.STEP;
            this._setValueEmit(this._value + delta);
            this.emit('drag-end');
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }
    
    
    get value() { return this._value; }
}

/** @exports QUtils.QPopupSwitch */
class QPopupSwitch extends QPopupItem {
    
    constructor({label = '', active = false, reactive = true} = {}) {
        super({reactive: reactive, activate: true});
        
        this.label = new St.Label({text: label});
        this.label.add_style_class_name('q-text-medium');
        this._statusLabel = new St.Label({text: '', style_class: 'popup-inactive-menu-item'});
        
        this._switch = new PopupMenu.Switch(active);
        
        this.addActor(this.label, {span: 0, expand: false});
        this.addActor(this._statusLabel, {span: 0, expand: false});
        
        this._statusBin = new St.Bin();
        this.addActor(this._statusBin, {span: -1, expand: false, align: St.Align.END});
        this._statusBin.child = this._switch.actor;
    }
    
    activate(event) {
        if (this._switch.actor.mapped) {
            this.toggle();
        }
        
        this.emit('activate', event, true);
    }
    
    toggle() {
        this._switch.toggle();
        this.emit('toggled', this._switch.state);
    }
    
    get state() {
        return this._switch.state;
    }
    
    setToggleState(state) {
        this._switch.setToggleState(state);
    }
}






















