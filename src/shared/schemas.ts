import { z } from 'zod';

export const FileActionSchema = z.enum([
  'word-to-pdf',
  'pdf-to-word',
  'excel-to-pdf',
  'pdf-to-excel',
  'ppt-to-pdf',
  'pdf-to-images',
  'img-to-png',
  'img-to-jpg',
  'img-to-webp',
  'img-compress',
  'images-to-pdf',
  'pdf-compress',
  'pdf-merge',
  'pdf-split',
  'pdf-rotate',
  'pdf-reverse',
  'pdf-page-numbers',
  'pdf-fit-a4',
  'pdf-2up',
  'pdf-clean-meta',
  'video-compress-wa',
  'video-compress-email',
]);

export const PickFilesSchema = z
  .object({
    filters: z
      .array(
        z.object({
          name: z.string().min(1).max(64),
          extensions: z.array(z.string().min(1).max(16)).min(1).max(20),
        }),
      )
      .max(10)
      .optional(),
    multiple: z.boolean().optional(),
  })
  .optional();

export const FileMagicRequestSchema = z.object({
  paths: z.array(z.string().min(1).max(1024)).min(1).max(40),
  action: FileActionSchema,
});

export const MediaControlSchema = z.enum(['playPause', 'next', 'prev']);

export const SetVolumeSchema = z.object({
  volume: z.number().min(0).max(100),
});

export const SetAppVolumeSchema = z.object({
  pid: z.number().int().positive(),
  volume: z.number().min(0).max(100),
});

export const SetAppMuteSchema = z.object({
  pid: z.number().int().positive(),
  muted: z.boolean(),
});

export const KillProcessSchema = z.object({
  pid: z.number().int().positive(),
});

export const ClipboardIdSchema = z.object({
  id: z.string().min(1).max(128),
});

export const CopyTextSchema = z.object({
  text: z.string().max(500_000),
});

export const OpenUrlSchema = z.object({
  url: z
    .string()
    .url()
    .refine((value) => value.startsWith('http://') || value.startsWith('https://'), {
      message: 'Only HTTP/HTTPS URLs are permitted',
    }),
});

export const RevealPathSchema = z.object({
  path: z.string().min(1).max(1024),
});

export const WifiDropStartSchema = z.object({
  mode: z.enum(['send', 'receive', 'duplex']).optional(),
  paths: z.array(z.string().min(1).max(1024)).max(40).optional(),
  ttlMinutes: z.number().int().min(1).max(60).optional(),
});

export const WifiSendFilesSchema = z.object({
  paths: z.array(z.string().min(1).max(1024)).min(1).max(40),
});

export const WifiSendTextSchema = z.object({
  text: z.string().trim().min(1).max(10_000),
});

export const OpenPathSchema = z.object({
  path: z.string().min(1).max(1024),
});

export const DropMinimizeSchema = z.object({
  minimized: z.boolean(),
});

export const DropPositionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const RegionRectSchema = z.object({
  x: z.number().min(0),
  y: z.number().min(0),
  width: z.number().min(16),
  height: z.number().min(16),
  displayBounds: z.object({
    x: z.number(),
    y: z.number(),
    width: z.number().positive(),
    height: z.number().positive(),
  }),
  scaleFactor: z.number().positive().max(6),
});

export const StartCaptureSchema = z.object({
  mode: z.enum(['ocr', 'record-gif', 'record-mp4']),
});

export const TranslateSchema = z.object({
  text: z.string().min(1).max(4000),
  targetLang: z.enum(['hi', 'en']),
});

export const UpdateSettingsSchema = z.object({
  autoStart: z.boolean().optional(),
  pinnedExpanded: z.boolean().optional(),
  translateEnabled: z.boolean().optional(),
  recordFormat: z.enum(['gif', 'mp4']).optional(),
  islandOpacity: z.number().min(30).max(100).optional(),
  islandAlerts: z
    .object({
      media: z.boolean().optional(),
      privacy: z.boolean().optional(),
      alerts: z.boolean().optional(),
      battery: z.boolean().optional(),
      timer: z.boolean().optional(),
      recorder: z.boolean().optional(),
    })
    .optional(),
});

export const MouseIgnoreSchema = z.object({
  ignore: z.boolean(),
});

export const GenerateQrSchema = z.object({
  text: z.string().min(1).max(2048),
});
