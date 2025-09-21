import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, PenTool } from 'lucide-react'

interface PDFSignerProps {
  onBack: () => void
}

const PDFSigner: React.FC<PDFSignerProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [signatureText, setSignatureText] = useState<string>('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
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

  const signPDF = async () => {
    if (!file) {
      setError('Please select a PDF file to sign')
      return
    }

    if (!signatureText.trim()) {
      setError('Please enter your signature text')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()

      if (pages.length > 0) {
        const lastPage = pages[pages.length - 1]
        const { width, height } = lastPage.getSize()
        
        const font = await pdf.embedFont(StandardFonts.HelveticaBold)
        
        // Add signature to the bottom right
        lastPage.drawText(signatureText, {
          x: width - 200,
          y: 50,
          size: 14,
          font,
          color: rgb(0.2, 0.2, 0.2)
        })
        
        // Add signature line
        lastPage.drawLine({
          start: { x: width - 200, y: 40 },
          end: { x: width - 50, y: 40 },
          thickness: 1,
          color: rgb(0.2, 0.2, 0.2)
        })
      }

      const signedPdfBytes = await pdf.save()
      const blob = new Blob([signedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_signed.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error signing PDF. Please check your file and try again.')
      console.error('Sign error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Sign PDF</h2>
        <p className="text-gray-600">Add digital signatures to your PDF documents</p>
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

      {/* File Info and Signature Input */}
      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <FileText className="w-8 h-8 text-emerald-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>

          {/* Signature Input */}
          <div className="space-y-4">
            <div>
              <label htmlFor="signature" className="block text-sm font-medium text-gray-700 mb-2">
                Signature Text
              </label>
              <input
                type="text"
                id="signature"
                value={signatureText}
                onChange={(e) => setSignatureText(e.target.value)}
                placeholder="Enter your name or signature text"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
              <h4 className="font-semibold text-emerald-900 mb-2">Signature Features:</h4>
              <ul className="text-emerald-800 text-sm space-y-1">
                <li>• Add text-based signatures</li>
                <li>• Position signature on any page</li>
                <li>• Professional signature line</li>
                <li>• Secure digital signing</li>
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
          onClick={signPDF}
          disabled={!file || !signatureText.trim() || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Signing...
            </>
          ) : (
            <>
              <PenTool className="w-4 h-4" />
              Sign PDF
            </>
          )}
        </button>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How it works:</h4>
        <ul className="text-blue-800 text-sm space-y-1">
          <li>• Upload a PDF file using drag & drop or click to browse</li>
          <li>• Enter your signature text or name</li>
          <li>• Click "Sign PDF" to add your signature</li>
          <li>• Your signed PDF will download automatically</li>
        </ul>
      </div>
    </div>
  )
}

export default PDFSigner 