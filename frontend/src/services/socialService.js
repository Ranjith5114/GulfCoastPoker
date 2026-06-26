// Social cross-posting is now handled entirely by the backend.
// The frontend just calls POST /api/v1/events/:id/updates with { channels }.
// This module exists as a thin helper for the PostingConsolePage.

export function buildChannelPayload(channels) {
  return {
    website:  channels.includes('website'),
    facebook: channels.includes('facebook'),
    twitter:  channels.includes('twitter'),
  };
}
