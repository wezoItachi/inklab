import databaseManifest from '../../../database/manifest.json' with { type: 'json' };

const headers = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function GET() {
  return Response.json(
    {
      status: 'ok',
      service: 'inklab',
      schemaVersion: 2,
      gameData: {
        parameterVersion: databaseManifest.gameVersion,
        compatibleClientVersion: databaseManifest.compatibleClientVersion,
        updatedAt: databaseManifest.updatedAt,
      },
    },
    { headers },
  );
}
