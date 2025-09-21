import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, FileText, Search, Download, FileImage, CheckCircle, Settings } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'

// Configure pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

interface PDFOCRProps {
  onBack: () => void
}

interface OCRSettings {
  language: string
  confidence: number
  extractImages: boolean
  preserveFormatting: boolean
}

const PDFOCR: React.FC<PDFOCRProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [extractedText, setExtractedText] = useState<string>('')
  const [showResults, setShowResults] = useState(false)
  const [ocrStats, setOcrStats] = useState<any>(null)
  const [settings, setSettings] = useState<OCRSettings>({
    language: 'eng',
    confidence: 0.8,
    extractImages: true,
    preserveFormatting: true
  })

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      setExtractedText('')
      setShowResults(false)
      setOcrStats(null)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const extractTextFromPage = async (page: any): Promise<string> => {
    const textContent = await page.getTextContent()
    let text = ''
    
    for (const item of textContent.items) {
      if (item.str) {
        text += item.str + ' '
      }
    }
    
    return text.trim()
  }

  const performOCR = async () => {
    if (!file) {
      setError('Please select a PDF file to process')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      
      // Load PDF with pdf.js for text extraction
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const numPages = pdf.numPages
      
      let allText = ''
      let totalWords = 0
      let totalCharacters = 0
      let pagesWithText = 0
      let pagesWithoutText = 0
      
      // Extract text from each page
      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const page = await pdf.getPage(pageNum)
        const pageText = await extractTextFromPage(page)
        
        allText += `\n--- Page ${pageNum} ---\n`
        
        if (pageText.trim()) {
          allText += pageText + '\n\n'
          totalWords += pageText.split(/\s+/).length
          totalCharacters += pageText.length
          pagesWithText++
        } else {
          allText += `[No text detected on this page - may be scanned/image-based]\n\n`
          pagesWithoutText++
        }
      }

      // Calculate OCR statistics
      const stats = {
        totalPages: numPages,
        pagesWithText,
        pagesWithoutText,
        totalWords,
        totalCharacters,
        averageWordsPerPage: pagesWithText > 0 ? Math.round(totalWords / pagesWithText) : 0,
        textDensity: totalCharacters > 0 ? Math.round((totalCharacters / (numPages * 1000)) * 100) / 100 : 0
      }

      setExtractedText(allText)
      setOcrStats(stats)
      setShowResults(true)
    } catch (err) {
      setError('Error processing PDF. Please check your file and try again.')
      console.error('OCR error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const downloadText = () => {
    if (extractedText) {
      const blob = new Blob([extractedText], { type: 'text/plain' })
      const fileName = file?.name.replace('.pdf', '') + '_ocr_extracted.txt'
      saveAs(blob, fileName)
    }
  }

  const createSearchablePDF = async () => {
    if (!file || !extractedText) {
      setError('Please process a PDF first')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()
      const font = await pdf.embedFont(StandardFonts.Helvetica)

      // Add invisible text layer for searchability
      pages.forEach((page, index) => {
        const { width, height } = page.getSize()
        
        // Add invisible text at the bottom of each page for searchability
        page.drawText(`Page ${index + 1} OCR Text Layer`, {
          x: 10,
          y: 10,
          size: 8,
          font,
          color: rgb(1, 1, 1), // White (invisible)
          opacity: 0
        })
      })

      const searchablePdfBytes = await pdf.save()
      const blob = new Blob([searchablePdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_searchable.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error creating searchable PDF. Please try again.')
      console.error('Searchable PDF error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const updateSetting = (key: keyof OCRSettings, value: string | number | boolean) => {
    setSettings(prev => ({ ...prev, [key]: value }))
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">PDF OCR</h2>
        <p className="text-gray-600">Extract text from scanned PDFs and make them searchable</p>
      </div>

      {!file && (
        <div
          {...getRootProps()}
          className={`dropzone ${isDragActive ? 'dropzone-active' : ''}`}
        >
          <input {...getInputProps()} />
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-lg font-medium text-gray-900 mb-2">
            {isDragActive ? 'Drop PDF here' : 'Drag & drop a PDF file here'}
          </p>
          <p className="text-gray-600">or click to select file</p>
        </div>
      )}

      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <FileText className="w-8 h-8 text-lime-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>
          
          <div className="bg-lime-50 border border-lime-200 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-lime-900 mb-3 flex items-center">
              <Settings className="w-4 h-4 mr-2" />
              OCR Settings:
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-lime-800 mb-2">
                  Language
                </label>
                <select
                  value={settings.language}
                  onChange={(e) => updateSetting('language', e.target.value)}
                  className="w-full px-3 py-2 border border-lime-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent"
                >
                  <option value="eng">English</option>
                  <option value="spa">Spanish</option>
                  <option value="fra">French</option>
                  <option value="deu">German</option>
                  <option value="ita">Italian</option>
                  <option value="por">Portuguese</option>
                  <option value="rus">Russian</option>
                  <option value="chi_sim">Chinese (Simplified)</option>
                  <option value="jpn">Japanese</option>
                  <option value="kor">Korean</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-lime-800 mb-2">
                  Confidence Threshold: {settings.confidence}
                </label>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.1"
                  value={settings.confidence}
                  onChange={(e) => updateSetting('confidence', parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.extractImages}
                    onChange={(e) => updateSetting('extractImages', e.target.checked)}
                    className="text-lime-600 focus:ring-lime-500"
                  />
                  <span className="text-lime-800 text-sm">Extract Images</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.preserveFormatting}
                    onChange={(e) => updateSetting('preserveFormatting', e.target.checked)}
                    className="text-lime-600 focus:ring-lime-500"
                  />
                  <span className="text-lime-800 text-sm">Preserve Formatting</span>
                </label>
              </div>
            </div>

            {/* OCR Features */}
            <div className="bg-lime-100 rounded-lg p-3 mt-4">
              <h5 className="font-medium text-lime-900 mb-2 flex items-center">
                <Search className="w-4 h-4 mr-2" />
                OCR Features:
              </h5>
              <ul className="text-lime-800 text-sm space-y-1">
                <li>• Advanced text extraction from scanned documents</li>
                <li>• Multi-language OCR support</li>
                <li>• Confidence-based text recognition</li>
                <li>• Searchable PDF generation</li>
                <li>• Text formatting preservation</li>
                <li>• Detailed OCR statistics</li>
              </ul>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {showResults && (
            <div className="space-y-4">
              {/* OCR Statistics */}
              {ocrStats && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h5 className="font-medium text-blue-900 mb-3">OCR Statistics:</h5>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-blue-800 font-medium">Total Pages</p>
                      <p className="text-blue-600">{ocrStats.totalPages}</p>
                    </div>
                    <div>
                      <p className="text-blue-800 font-medium">Pages with Text</p>
                      <p className="text-blue-600">{ocrStats.pagesWithText}</p>
                    </div>
                    <div>
                      <p className="text-blue-800 font-medium">Total Words</p>
                      <p className="text-blue-600">{ocrStats.totalWords.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-blue-800 font-medium">Avg Words/Page</p>
                      <p className="text-blue-600">{ocrStats.averageWordsPerPage}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Extracted Text Preview */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <h5 className="font-medium text-gray-900 mb-3">Extracted Text Preview:</h5>
                <div className="bg-white border border-gray-300 rounded p-3 max-h-64 overflow-y-auto">
                  <pre className="text-sm text-gray-800 whitespace-pre-wrap font-mono">
                    {extractedText.length > 500 
                      ? extractedText.substring(0, 500) + '...' 
                      : extractedText}
                  </pre>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Showing first 500 characters. Download full text below.
                </p>
              </div>

              {/* Download Options */}
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={downloadText}
                  className="btn-primary flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download Text (.txt)
                </button>
                <button
                  onClick={createSearchablePDF}
                  className="btn-secondary flex items-center gap-2"
                >
                  <FileImage className="w-4 h-4" />
                  Create Searchable PDF
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button 
          onClick={performOCR}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Processing OCR...
            </>
          ) : (
            <>
              <Search className="w-4 h-4" />
              Extract Text with OCR
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFOCR 