import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Scissors } from 'lucide-react'

interface PDFSplitterProps {
  onBack: () => void
}

const PDFSplitter: React.FC<PDFSplitterProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [pageRanges, setPageRanges] = useState<string>('')
  const [totalPages, setTotalPages] = useState<number>(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      
      try {
        const arrayBuffer = await pdfFile.arrayBuffer()
        const pdf = await PDFDocument.load(arrayBuffer)
        setTotalPages(pdf.getPageCount())
      } catch (err) {
        setError('Error reading PDF file')
      }
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const parsePageRanges = (ranges: string): number[] => {
    const pages: number[] = []
    const parts = ranges.split(',').map(part => part.trim())
    
    for (const part of parts) {
      if (part.includes('-')) {
        const [start, end] = part.split('-').map(num => parseInt(num.trim()))
        if (!isNaN(start) && !isNaN(end) && start <= end) {
          for (let i = start; i <= end; i++) {
            if (i >= 1 && i <= totalPages && !pages.includes(i)) {
              pages.push(i)
            }
          }
        }
      } else {
        const page = parseInt(part)
        if (!isNaN(page) && page >= 1 && page <= totalPages && !pages.includes(page)) {
          pages.push(page)
        }
      }
    }
    
    return pages.sort((a, b) => a - b)
  }

  const splitPDF = async () => {
    if (!file || !pageRanges.trim()) {
      setError('Please select a PDF file and specify page ranges')
      return
    }

    const pages = parsePageRanges(pageRanges)
    if (pages.length === 0) {
      setError('No valid pages specified. Use format like "1-3, 5, 7-9"')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const newPdf = await PDFDocument.create()

      for (const pageNum of pages) {
        const [copiedPage] = await newPdf.copyPages(pdf, [pageNum - 1])
        newPdf.addPage(copiedPage)
      }

      const splitPdfBytes = await newPdf.save()
      const blob = new Blob([splitPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_split.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error splitting PDF. Please check your file and try again.')
      console.error('Split error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Split PDF</h2>
        <p className="text-gray-600">Extract specific pages from your PDF document</p>
      </div>

      {/* Dropzone */}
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

      {/* File Info */}
      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-4">
            <FileText className="w-8 h-8 text-red-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)} • {totalPages} pages</p>
            </div>
          </div>

          {/* Page Range Input */}
          <div className="space-y-4">
            <div>
              <label htmlFor="pageRanges" className="block text-sm font-medium text-gray-700 mb-2">
                Page Ranges
              </label>
              <input
                type="text"
                id="pageRanges"
                value={pageRanges}
                onChange={(e) => setPageRanges(e.target.value)}
                placeholder="e.g., 1-3, 5, 7-9"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-500 mt-1">
                Specify pages to extract (1-{totalPages})
              </p>
            </div>

            {/* Examples */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Examples:</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• <code className="bg-white px-1 rounded">1-3</code> - Pages 1, 2, and 3</li>
                <li>• <code className="bg-white px-1 rounded">1,3,5</code> - Pages 1, 3, and 5</li>
                <li>• <code className="bg-white px-1 rounded">1-3, 5, 7-9</code> - Pages 1-3, 5, and 7-9</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={onBack}
          className="btn-secondary"
        >
          Back to Tools
        </button>
        <button
          onClick={splitPDF}
          disabled={!file || !pageRanges.trim() || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Splitting...
            </>
          ) : (
            <>
              <Scissors className="w-4 h-4" />
              Split PDF
            </>
          )}
        </button>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How it works:</h4>
        <ul className="text-blue-800 text-sm space-y-1">
          <li>• Upload a PDF file using drag & drop or click to browse</li>
          <li>• Enter page ranges in the format shown above</li>
          <li>• Click "Split PDF" to extract the specified pages</li>
          <li>• Your split PDF will download automatically</li>
        </ul>
      </div>
    </div>
  )
}

export default PDFSplitter 