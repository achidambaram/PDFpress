import React, { useState } from 'react'
import { FileText, Scissors, FileText as FileTextIcon, Image, Upload, Download, X, Check, Zap, Unlock, Move, Languages, Presentation } from 'lucide-react'
import PDFMerger from './components/PDFMerger'
import PDFSplitter from './components/PDFSplitter'
import PDFCompressor from './components/PDFCompressor'
import PDFToWord from './components/PDFToWord'
import PDFWatermarker from './components/PDFWatermarker'
import PDFImageExtractor from './components/PDFImageExtractor'
import PDFEditor from './components/PDFEditor'
import PDFSigner from './components/PDFSigner'
import PDFProtector from './components/PDFProtector'
import PDFRotator from './components/PDFRotator'
import PDFOCR from './components/PDFOCR'
import PDFAnnotator from './components/PDFAnnotator'
import PDFCreator from './components/PDFCreator'
import PDFUnlocker from './components/PDFUnlocker'
import PDFReorder from './components/PDFReorder'
import PDFTranslator from './components/PDFTranslator'
import PDFToPowerPoint from './components/PDFToPowerPoint'

type ToolType = 'merge' | 'split' | 'compress' | 'convert' | 'watermark' | 'extract' | 'edit' | 'sign' | 'protect' | 'rotate' | 'ocr' | 'annotate' | 'create' | 'unlock' | 'reorder' | 'translate' | 'powerpoint'

interface Tool {
  id: ToolType
  name: string
  description: string
  icon: React.ReactNode
  color: string
}

const tools: Tool[] = [
  {
    id: 'merge',
    name: 'Merge PDFs',
    description: 'Combine multiple PDFs into one document',
    icon: <FileText className="w-6 h-6" />,
    color: 'bg-blue-500'
  },
  {
    id: 'split',
    name: 'Split PDFs',
    description: 'Extract pages by range (e.g., "pages 1-3, 5, 7-9")',
    icon: <Scissors className="w-6 h-6" />,
    color: 'bg-green-500'
  },
  {
    id: 'compress',
    name: 'Compress PDFs',
    description: 'Reduce file size for email/websites',
    icon: <Zap className="w-6 h-6" />,
    color: 'bg-orange-500'
  },
  {
    id: 'convert',
    name: 'PDF to Word',
    description: 'Convert PDF to editable Word document',
    icon: <FileTextIcon className="w-6 h-6" />,
    color: 'bg-purple-500'
  },
  {
    id: 'watermark',
    name: 'Add Watermark',
    description: 'Add text or image watermarks to PDFs',
    icon: <Image className="w-6 h-6" />,
    color: 'bg-red-500'
  },
  {
    id: 'extract',
    name: 'Extract Images',
    description: 'Pull out embedded JPG/PNG images from PDFs',
    icon: <Image className="w-6 h-6" />,
    color: 'bg-indigo-500'
  },
  {
    id: 'edit',
    name: 'Edit PDF',
    description: 'Edit text, images, and content in PDFs',
    icon: <FileText className="w-6 h-6" />,
    color: 'bg-teal-500'
  },
  {
    id: 'sign',
    name: 'Sign PDF',
    description: 'Add digital signatures to PDF documents',
    icon: <FileText className="w-6 h-6" />,
    color: 'bg-emerald-500'
  },
  {
    id: 'protect',
    name: 'Protect PDF',
    description: 'Add password protection and encryption',
    icon: <FileText className="w-6 h-6" />,
    color: 'bg-cyan-500'
  },
  {
    id: 'rotate',
    name: 'Rotate PDF',
    description: 'Rotate pages 90°, 180°, or 270°',
    icon: <FileText className="w-6 h-6" />,
    color: 'bg-pink-500'
  },
  {
    id: 'ocr',
    name: 'PDF OCR',
    description: 'Make scanned PDFs searchable with OCR',
    icon: <FileText className="w-6 h-6" />,
    color: 'bg-lime-500'
  },
  {
    id: 'annotate',
    name: 'Annotate PDF',
    description: 'Add comments, highlights, and notes',
    icon: <FileText className="w-6 h-6" />,
    color: 'bg-amber-500'
  },
  {
    id: 'create',
    name: 'Create PDF',
    description: 'Create PDFs from text, images, or web pages',
    icon: <FileText className="w-6 h-6" />,
    color: 'bg-violet-500'
  },
  {
    id: 'unlock',
    name: 'Unlock PDF',
    description: 'Open password-protected PDF files',
    icon: <Unlock className="w-6 h-6" />,
    color: 'bg-purple-500'
  },
  {
    id: 'reorder',
    name: 'Reorder PDF Pages',
    description: 'Drag-and-drop page rearranging for reports/portfolios',
    icon: <Move className="w-6 h-6" />,
    color: 'bg-purple-600'
  },
  {
    id: 'translate',
    name: 'Translate Documents',
    description: 'Translate PDFs, images, and Word docs to multiple languages',
    icon: <Languages className="w-6 h-6" />,
    color: 'bg-indigo-500'
  },
  {
    id: 'powerpoint',
    name: 'PDF to PowerPoint',
    description: 'Convert PDFs to PowerPoint presentations with automatic slide generation',
    icon: <Presentation className="w-6 h-6" />,
    color: 'bg-blue-600'
  }
]

function App() {
  const [selectedTool, setSelectedTool] = useState<ToolType | null>(null)

  const renderToolContent = () => {
    switch (selectedTool) {
      case 'merge':
        return <PDFMerger onBack={() => setSelectedTool(null)} />
      case 'split':
        return <PDFSplitter onBack={() => setSelectedTool(null)} />
      case 'compress':
        return <PDFCompressor onBack={() => setSelectedTool(null)} />
      case 'convert':
        return <PDFToWord onBack={() => setSelectedTool(null)} />
      case 'watermark':
        return <PDFWatermarker onBack={() => setSelectedTool(null)} />
      case 'extract':
        return <PDFImageExtractor onBack={() => setSelectedTool(null)} />
      case 'edit':
        return <PDFEditor onBack={() => setSelectedTool(null)} />
      case 'sign':
        return <PDFSigner onBack={() => setSelectedTool(null)} />
      case 'protect':
        return <PDFProtector onBack={() => setSelectedTool(null)} />
      case 'rotate':
        return <PDFRotator onBack={() => setSelectedTool(null)} />
      case 'ocr':
        return <PDFOCR onBack={() => setSelectedTool(null)} />
      case 'annotate':
        return <PDFAnnotator onBack={() => setSelectedTool(null)} />
      case 'create':
        return <PDFCreator onBack={() => setSelectedTool(null)} />
      case 'unlock':
        return <PDFUnlocker onBack={() => setSelectedTool(null)} />
      case 'reorder':
        return <PDFReorder onBack={() => setSelectedTool(null)} />
      case 'translate':
        return <PDFTranslator onBack={() => setSelectedTool(null)} />
      case 'powerpoint':
        return <PDFToPowerPoint onBack={() => setSelectedTool(null)} />
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <h1 
                  className="text-2xl font-bold text-gray-900 cursor-pointer hover:text-primary-600 transition-colors"
                  onClick={() => setSelectedTool(null)}
                >
                  PDFPress
                </h1>
              </div>
              <p className="ml-4 text-gray-600">Professional PDF Tools</p>
            </div>
            {selectedTool && (
              <button
                onClick={() => setSelectedTool(null)}
                className="btn-secondary flex items-center gap-2"
              >
                <X className="w-4 h-4" />
                Back to Tools
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!selectedTool ? (
          <div className="space-y-8">
            {/* Hero Section */}
            <div className="text-center space-y-4">
              <h2 className="text-4xl font-bold text-gray-900">
                Professional PDF Processing Tools
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Merge, split, compress, convert, and watermark PDFs with ease. 
                Perfect for contracts, reports, resumes, and more.
              </p>
            </div>

            {/* Tools Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {tools.map((tool) => (
                <div
                  key={tool.id}
                  onClick={() => setSelectedTool(tool.id)}
                  className="card hover:shadow-lg transition-all duration-200 cursor-pointer group"
                >
                  <div className="flex items-start space-x-4">
                    <div className={`${tool.color} p-3 rounded-lg text-white group-hover:scale-110 transition-transform duration-200`}>
                      {tool.icon}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                        {tool.name}
                      </h3>
                      <p className="text-gray-600 mt-1">{tool.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Features Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-6 text-center">
                Why Choose PDFPress?
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6 text-primary-600" />
                  </div>
                  <h4 className="font-semibold text-gray-900">No Registration</h4>
                  <p className="text-gray-600 text-sm">Start processing PDFs immediately</p>
                </div>
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mx-auto">
                    <Upload className="w-6 h-6 text-primary-600" />
                  </div>
                  <h4 className="font-semibold text-gray-900">Drag & Drop</h4>
                  <p className="text-gray-600 text-sm">Easy file upload interface</p>
                </div>
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mx-auto">
                    <Download className="w-6 h-6 text-primary-600" />
                  </div>
                  <h4 className="font-semibold text-gray-900">Instant Download</h4>
                  <p className="text-gray-600 text-sm">Get your processed files immediately</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="animate-fade-in">
            {renderToolContent()}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-gray-600">
            <p>&copy; 2024 PDFPress. Professional PDF processing tools.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App 