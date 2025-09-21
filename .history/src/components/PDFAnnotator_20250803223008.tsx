import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, FileText, MessageSquare, Type, Highlighter, Download } from 'lucide-react'

interface PDFAnnotatorProps {
  onBack: () => void
}

interface Annotation {
  id: string
  type: 'comment' | 'highlight' | 'note'
  text: string
  page: number
  x: number
  y: number
}

const PDFAnnotator: React.FC<PDFAnnotatorProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [annotationType, setAnnotationType] = useState<'comment' | 'highlight' | 'note'>('comment')
  const [annotationText, setAnnotationText] = useState('')
  const [selectedPage, setSelectedPage] = useState(1)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      setAnnotations([])
      setAnnotationText('')
      setSelectedPage(1)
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

  const addAnnotation = () => {
    if (!annotationText.trim()) {
      setError('Please enter annotation text')
      return
    }

    const newAnnotation: Annotation = {
      id: Date.now().toString(),
      type: annotationType,
      text: annotationText,
      page: selectedPage,
      x: Math.random() * 400 + 50, // Random position for demo
      y: Math.random() * 500 + 50
    }

    setAnnotations([...annotations, newAnnotation])
    setAnnotationText('')
    setError(null)
  }

  const removeAnnotation = (id: string) => {
    setAnnotations(annotations.filter(ann => ann.id !== id))
  }

  const annotatePDF = async () => {
    if (!file) {
      setError('Please select a PDF file to annotate')
      return
    }

    if (annotations.length === 0) {
      setError('Please add at least one annotation')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()
      const font = await pdf.embedFont(StandardFonts.Helvetica)

      // Add annotations to the PDF
      annotations.forEach(annotation => {
        if (annotation.page <= pages.length) {
          const page = pages[annotation.page - 1]
          const { width, height } = page.getSize()

          // Calculate position (normalize to page coordinates)
          const x = Math.min(annotation.x, width - 100)
          const y = height - Math.min(annotation.y, height - 50)

          if (annotation.type === 'comment') {
            // Add comment box
            page.drawRectangle({
              x: x - 5,
              y: y - 20,
              width: 200,
              height: 25,
              color: rgb(1, 1, 0.8), // Light yellow
              opacity: 0.3
            })
            page.drawText(`💬 ${annotation.text}`, {
              x,
              y,
              size: 10,
              font,
              color: rgb(0, 0, 0)
            })
          } else if (annotation.type === 'highlight') {
            // Add highlight
            page.drawRectangle({
              x: x - 5,
              y: y - 15,
              width: 200,
              height: 15,
              color: rgb(1, 1, 0), // Yellow highlight
              opacity: 0.3
            })
            page.drawText(`🔍 ${annotation.text}`, {
              x,
              y,
              size: 10,
              font,
              color: rgb(0, 0, 0)
            })
          } else if (annotation.type === 'note') {
            // Add note
            page.drawText(`📝 ${annotation.text}`, {
              x,
              y,
              size: 10,
              font,
              color: rgb(0.8, 0.2, 0.2) // Red for notes
            })
          }
        }
      })

      const annotatedPdfBytes = await pdf.save()
      const blob = new Blob([annotatedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_annotated.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error annotating PDF. Please check your file and try again.')
      console.error('Annotation error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const downloadAnnotations = () => {
    if (annotations.length === 0) {
      setError('No annotations to download')
      return
    }

    let text = 'PDF Annotations\n================\n\n'
    annotations.forEach((ann, index) => {
      text += `${index + 1}. ${ann.type.toUpperCase()} (Page ${ann.page})\n`
      text += `   Text: ${ann.text}\n\n`
    })

    const blob = new Blob([text], { type: 'text/plain' })
    const fileName = file?.name.replace('.pdf', '') + '_annotations.txt'
    saveAs(blob, fileName)
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Annotate PDF</h2>
        <p className="text-gray-600">Add comments, highlights, and notes to PDFs</p>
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
            <FileText className="w-8 h-8 text-amber-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>
          
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-amber-900 mb-3">Add Annotation:</h4>
            
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-amber-800 mb-2">
                    Annotation Type
                  </label>
                  <select
                    value={annotationType}
                    onChange={(e) => setAnnotationType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  >
                    <option value="comment">💬 Comment</option>
                    <option value="highlight">🔍 Highlight</option>
                    <option value="note">📝 Note</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-amber-800 mb-2">
                    Page Number
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={selectedPage}
                    onChange={(e) => setSelectedPage(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-amber-800 mb-2">
                    &nbsp;
                  </label>
                  <button
                    onClick={addAnnotation}
                    className="w-full btn-primary text-sm"
                  >
                    Add Annotation
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-amber-800 mb-2">
                  Annotation Text
                </label>
                <textarea
                  value={annotationText}
                  onChange={(e) => setAnnotationText(e.target.value)}
                  placeholder="Enter your annotation text..."
                  className="w-full px-3 py-2 border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  rows={3}
                />
              </div>
            </div>
          </div>

          {annotations.length > 0 && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
              <h4 className="font-semibold text-gray-900 mb-3">Current Annotations ({annotations.length}):</h4>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {annotations.map((ann, index) => (
                  <div key={ann.id} className="flex items-center justify-between bg-white p-2 rounded border">
                    <div className="flex-1">
                      <span className="text-sm font-medium text-gray-700">
                        {ann.type === 'comment' ? '💬' : ann.type === 'highlight' ? '🔍' : '📝'} 
                        {ann.type.charAt(0).toUpperCase() + ann.type.slice(1)} (Page {ann.page})
                      </span>
                      <p className="text-sm text-gray-600">{ann.text}</p>
                    </div>
                    <button
                      onClick={() => removeAnnotation(ann.id)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={downloadAnnotations}
                className="btn-secondary flex items-center gap-2 text-sm mt-3"
              >
                <Download className="w-4 h-4" />
                Download Annotations List
              </button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button 
          onClick={annotatePDF}
          disabled={!file || annotations.length === 0 || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Adding Annotations...
            </>
          ) : (
            <>
              <MessageSquare className="w-4 h-4" />
              Annotate PDF
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFAnnotator 