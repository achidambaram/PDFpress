# PDFPress - Professional PDF Processing Tools

A comprehensive web application for PDF processing with a modern, user-friendly interface. Built with React, TypeScript, and Tailwind CSS.

## Features

### 🔗 Merge PDFs
- Drag-and-drop interface to combine multiple PDFs
- Reorder files before merging
- Perfect for contracts, reports, and resumes

### ✂️ Split PDFs
- Extract pages by range (e.g., "pages 1-3, 5, 7-9")
- Ideal for sharing only parts of sensitive documents
- Supports complex page range specifications

### 📦 Compress PDFs
- Reduce file size for email and websites
- Quality slider for balancing size vs. quality
- Critical for freelancers and businesses

### 📄 PDF to Word
- Convert PDF to editable Word documents
- OCR capabilities for scanned documents
- Preserves formatting where possible

### 🏷️ Add Watermarks
- Text or image watermarks
- Customizable position, size, and opacity
- Perfect for branding and security

### 🌍 Translate Documents
- Translate PDFs, images, and Word documents
- Support for 30+ languages
- OCR text extraction from images
- Real-time translation with API integration

## Technology Stack

- **Frontend**: React 18 with TypeScript
- **Styling**: Tailwind CSS
- **PDF Processing**: pdf-lib
- **File Handling**: react-dropzone, file-saver
- **Icons**: Lucide React
- **Build Tool**: Vite
- **Translation**: LibreTranslate API, Google Translate API

## Getting Started

### Prerequisites
- Node.js 16+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd PDFPress
```

2. Install dependencies:
```bash
npm install
```

3. (Optional) Configure Translation API Keys:
   Create a `.env` file in the root directory and add your API keys:
   ```bash
   # Google Translate API Key (optional - for better translation quality)
   VITE_GOOGLE_TRANSLATE_API_KEY=your_google_translate_api_key_here
   ```
   
   **Note**: The app uses LibreTranslate API by default (free and open source). Google Translate API is optional for enhanced translation quality.

4. Start the development server:
```bash
npm run dev
```

5. Open your browser and navigate to `http://localhost:3000`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Project Structure

```
PDFPress/
├── src/
│   ├── components/
│   │   ├── PDFMerger.tsx      # PDF merging functionality
│   │   ├── PDFSplitter.tsx    # PDF splitting functionality
│   │   ├── PDFCompressor.tsx  # PDF compression functionality
│   │   ├── PDFToWord.tsx      # PDF to Word conversion
│   │   └── PDFWatermarker.tsx # Watermark functionality
│   ├── App.tsx                # Main application component
│   ├── main.tsx              # Application entry point
│   └── index.css             # Global styles
├── public/                   # Static assets
├── package.json             # Dependencies and scripts
├── vite.config.ts           # Vite configuration
├── tailwind.config.js       # Tailwind CSS configuration
└── README.md               # This file
```

## Usage

### Merge PDFs
1. Click on "Merge PDFs" from the main menu
2. Drag and drop multiple PDF files or click to browse
3. Reorder files using the up/down arrows if needed
4. Click "Merge PDFs" to combine all files
5. Download the merged PDF automatically

### Split PDFs
1. Click on "Split PDFs" from the main menu
2. Upload a single PDF file
3. Enter page ranges (e.g., "1-3, 5, 7-9")
4. Click "Split PDF" to extract the specified pages
5. Download the split PDF automatically

### Compress PDFs
1. Click on "Compress PDFs" from the main menu
2. Upload a PDF file
3. Adjust the quality slider to balance size vs. quality
4. Click "Compress PDF" to reduce file size
5. Download the compressed PDF automatically

### PDF to Word
1. Click on "PDF to Word" from the main menu
2. Upload a PDF file
3. Click "Convert to Word" to create an editable document
4. Download the Word document automatically

### Add Watermarks
1. Click on "Add Watermark" from the main menu
2. Upload a PDF file
3. Choose between text or image watermark
4. Customize settings (size, opacity, position)
5. Click "Add Watermark" to process the PDF
6. Download the watermarked PDF automatically

### Translate Documents
1. Click on "Translate Documents" from the main menu
2. Upload a PDF, image, or Word document
3. Select source and target languages
4. Configure translation settings (confidence, formatting)
5. Click "Translate Document" to process
6. Download translated text or PDF automatically

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

### Adding New Features

1. Create a new component in `src/components/`
2. Add the feature to the tools array in `App.tsx`
3. Implement the functionality using pdf-lib or other appropriate libraries
4. Add proper error handling and user feedback
5. Test thoroughly with various PDF files

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Future Enhancements

- [ ] User authentication and file storage
- [ ] Batch processing capabilities
- [ ] More file format support
- [ ] Advanced OCR features
- [ ] Cloud storage integration
- [ ] API for third-party integrations

## Support

For support or questions, please open an issue on GitHub or contact the development team. 