export default [
  {
    files: ['src/apps/public/**/*.{js,jsx}', 'src/shared/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/apps/admin', '@/apps/admin/*', '**/apps/admin/**'],
              message: 'Public and shared modules must never import from src/apps/admin.',
            },
          ],
        },
      ],
    },
  },
];

