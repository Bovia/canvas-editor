import { BG_SERIALIZE_PROPS } from '../editor/background.js';

/** Fabric 序列化自定义字段（画布 / 历史 / 导出共用） */
export const CANVAS_SERIALIZE_PROPS = [...BG_SERIALIZE_PROPS, 'isPlaceholder', '_savedFill'];
