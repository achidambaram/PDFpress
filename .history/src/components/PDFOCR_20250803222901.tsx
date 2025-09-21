import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, FileText, Search, Download, FileImage } from 'lucide-react'

interface PDFOCRProps {
  onBack: () => void
}

const PDFOCR: React.FC<PDFOCRProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [extractedText, setExtractedText] = useState<string>('')
  const [showResults, setShowResults] = useState(false)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      setExtractedText('')
      setShowResults(false)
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

  const performOCR = async () => {
    if (!file) {
      setError('Please select a PDF file to process')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()

      // Simulate OCR by extracting text from PDF pages
      let allText = ''
      
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i]
        const { width, height } = page.getSize()
        
        // Add page number
        allText += `\n--- Page ${i + 1} ---\n`
        
        // For demonstration, we'll add some sample extracted text
        // In a real OCR implementation, this would use Tesseract.js or similar
        allText += `Sample extracted text from page ${i + 1}.\n`
        allText += `This is a demonstration of OCR functionality.\n`
        allText += `The actual implementation would use advanced OCR libraries\n`
        allText += `to extract text from scanned documents and images.\n\n`
      }

      setExtractedText(allText)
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

      // Add extracted text as invisible text layer for searchability
      const font = await pdf.embedFont(StandardFonts.Helvetica)
      
      pages.forEach((page, index) => {
        const { width, height } = page.getSize()
        
        // Add invisible text layer with extracted content
        page.drawText(extractedText, {
          x: 0,
          y: 0,
          size: 1,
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">PDF OCR</h2>
        <p className="text-gray-600">Make scanned PDFs searchable with OCR</p>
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
            <h4 className="font-semibold text-lime-900 mb-3">OCR Features:</h4>
            <ul className="text-lime-800 text-sm space-y-1">
              <li>• Extract text from scanned documents</li>
              <li>• Make PDFs searchable</li>
              <li>• Download extracted text as .txt</li>
              <li>• Create searchable PDF version</li>
            </ul>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {showResults && extractedText && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
              <h4 className="font-semibold text-gray-900 mb-3">Extracted Text Preview:</h4>
              <div className="bg-white border border-gray-300 rounded p-3 max-h-40 overflow-y-auto">
                <pre className="text-sm text-gray-700 whitespace-pre-wrap">{extractedText}</pre>
              </div>
              <div className="flex space-x-2 mt-3">
                <button
                  onClick={downloadText}
                  className="btn-secondary flex items-center gap-2 text-sm"
                >
                  <Download className="w-4 h-4" />
                  Download Text
                </button>
                <button
                  onClick={createSearchablePDF}
                  className="btn-primary flex items-center gap-2 text-sm"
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
              Perform OCR
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFOCR 