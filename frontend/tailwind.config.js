/** @type {import('tailwindcss').Config} */
// Tokens mapped from frontend/src/styles/colors.css (new palette 2026-06-25)
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        poker: {
          // Background levels
          dark:    '#0C1818',  // --color-4  : page background (near-black teal)
          surface: '#1A2E44',  // --color-surface: elevated input/nav surfaces
          card:    '#05121c',  // --color-9  : card backgrounds (dark navy)
          // Borders
          border:  '#2A4A6A',  // between card and bg — subtle navy border
          // Primary text
          white:   '#FFFFFF',  // --color-20
          // Accent colors
          gold:    '#F0A014',  // --color-18 : primary gold accent
          amber:   '#B47830',  // --color-16 : secondary amber/bronze
          tan:     '#C0A884',  // --color-17 : warm champagne tan
          // Action / status
          red:     '#904824',  // --color-15 : danger / CTA dark orange-red
          teal:    '#8CF0DC',  // --color-3  : live highlight / mint
          // Blues
          blue:    '#3C8CB4',  // --color-7  : info / links (steel blue)
          'blue-deep': '#3C78A8', // --color-8 : hover / focus blue
          'blue-mid':  '#6CA8C0', // --color-6 : medium blue
          // Text helpers
          muted:   '#8CA0A0',  // --color-5  : muted / placeholder text
          gray:    '#505050',  // --color-2  : medium gray
          // Misc
          'pale':  '#C0D8F0',  // --color-11 : pale highlight blue
          olive:   '#606054',  // --color-19 : footer / olive gray
          rose:    '#9C6C6C',  // --color-13 : dusty rose
        }
      },
      fontFamily: {
        display: ['Georgia', 'serif'],
      },
      boxShadow: {
        'glow-gold': '0 0 24px rgba(240,160,20,0.18)',
        'glow-teal': '0 0 20px rgba(140,240,220,0.14)',
        'glow-red':  '0 0 20px rgba(144,72,36,0.28)',
        'card':      '0 4px 24px rgba(0,0,0,0.5)',
        'card-hover':'0 8px 32px rgba(0,0,0,0.6)',
      },
    },
  },
  plugins: [],
}
