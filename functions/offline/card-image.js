import {offlineCardImage} from '../../lib/offline-card-image.js';
export const onRequest=context=>offlineCardImage(context.request);
