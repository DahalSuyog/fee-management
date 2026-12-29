import { ConfigService } from '@nestjs/config';
import { createApp } from './create-app.js';

const app = await createApp();
await app.listen(app.get(ConfigService).get<number>('PORT', 4000));
