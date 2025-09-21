import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, FileText, Plus, Type, Image as ImageIcon, Download } from 'lucide-react'

interface PDFCreatorProps {
  onBack: () => void
}

const PDFCreator: React.FC<PDFCreatorProps> = ({ onBack }) => {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploadedImages, setUploadedImages] = useState<File[]>([])

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const imageFiles = acceptedFiles.filter(file => 
      file.type.startsWith('image/')
    )
    setUploadedImages(prev => [...prev, ...imageFiles])
    setError(null)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp']
    },
    multiple: true
  })

  const removeImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index))
  }

  const createPDF = async () => {
    if (!title.trim() && !content.trim() && uploadedImages.length === 0) {
      setError('Please add at least a title, content, or images')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const pdf = await PDFDocument.create()
      const font = await pdf.embedFont(StandardFonts.Helvetica)
      const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold)

      let currentY = 750 // Start from top of page
      const pageWidth = 595
      const pageHeight = 842
      const margin = 50
      const lineHeight = 20

      // Add title
      if (title.trim()) {
        const titlePage = pdf.addPage([pageWidth, pageHeight])
        titlePage.drawText(title, {
          x: margin,
          y: currentY,
          size: 24,
          font: boldFont,
          color: rgb(0, 0, 0)
        })
        currentY -= 40
      }

      // Add content
      if (content.trim()) {
        const contentPage = title.trim() ? pdf.addPage([pageWidth, pageHeight]) : pdf.addPage([pageWidth, pageHeight])
        currentY = 750

        const words = content.split(' ')
        let line = ''
        let page = contentPage

        for (const word of words) {
          const testLine = line + (line ? ' ' : '') + word
          const textWidth = font.widthOfTextAtSize(testLine, 12)

          if (textWidth > pageWidth - 2 * margin) {
            // Draw current line and start new line
            page.drawText(line, {
              x: margin,
              y: currentY,
              size: 12,
              font,
              color: rgb(0, 0, 0)
            })
            currentY -= lineHeight
            line = word

            // Check if we need a new page
            if (currentY < margin + 50) {
              page = pdf.addPage([pageWidth, pageHeight])
              currentY = 750
            }
          } else {
            line = testLine
          }
        }

        // Draw the last line
        if (line) {
          page.drawText(line, {
            x: margin,
            y: currentY,
            size: 12,
            font,
            color: rgb(0, 0, 0)
          })
        }
      }

      // Add images
      for (const imageFile of uploadedImages) {
        try {
          const imageBytes = await imageFile.arrayBuffer()
          let image

          try {
            image = await pdf.embedPng(imageBytes)
          } catch (pngError) {
            try {
              image = await pdf.embedJpg(imageBytes)
            } catch (jpgError) {
              console.warn('Could not embed image:', imageFile.name)
              continue
            }
          }

          // Check if we need a new page for the image
          if (currentY < 200) {
            const newPage = pdf.addPage([pageWidth, pageHeight])
            currentY = 750
          }

          // Calculate image dimensions to fit on page
          const maxWidth = pageWidth - 2 * margin
          const maxHeight = 400
          const imageWidth = image.width
          const imageHeight = image.height

          let displayWidth = imageWidth
          let displayHeight = imageHeight

          if (displayWidth > maxWidth) {
            displayHeight = (displayHeight * maxWidth) / displayWidth
            displayWidth = maxWidth
          }

          if (displayHeight > maxHeight) {
            displayWidth = (displayWidth * maxHeight) / displayHeight
            displayHeight = maxHeight
          }

          // Get current page (last page)
          const pages = pdf.getPages()
          const currentPage = pages[pages.length - 1]

          currentPage.drawImage(image, {
            x: margin,
            y: currentY - displayHeight,
            width: displayWidth,
            height: displayHeight
          })

          currentY -= displayHeight + 20
        } catch (imgError) {
          console.warn('Error processing image:', imageFile.name, imgError)
        }
      }

      const pdfBytes = await pdf.save()
      const blob = new Blob([pdfBytes], { type: 'application/pdf' })
      
      const fileName = title.trim() ? `${title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf` : 'created_document.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error creating PDF. Please check your content and try again.')
      console.error('PDF creation error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const clearAll = () => {
    setTitle('')
    setContent('')
    setUploadedImages([])
    setError(null)
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Create PDF</h2>
        <p className="text-gray-600">Create PDFs from text, images, or web pages</p>
      </div>

      <div className="card">
        <div className="space-y-6">
          {/* Title Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter document title..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
            />
          </div>

          {/* Content Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Document Content
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Enter your document content here..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
              rows={8}
            />
          </div>

          {/* Image Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Add Images (Optional)
            </label>
            <div
              {...getRootProps()}
              className={`border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-violet-400 transition-colors duration-200 cursor-pointer ${isDragActive ? 'border-violet-500 bg-violet-50' : ''}`}
            >
              <input {...getInputProps()} />
              <ImageIcon className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600">
                {isDragActive ? 'Drop images here' : 'Drag & drop images here, or click to select'}
              </p>
              <p className="text-xs text-gray-500 mt-1">Supports PNG, JPG, JPEG, GIF, BMP</p>
            </div>
          </div>

          {/* Uploaded Images Preview */}
          {uploadedImages.length > 0 && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-3">Uploaded Images ({uploadedImages.length}):</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {uploadedImages.map((image, index) => (
                  <div key={index} className="relative group">
                    <img
                      src={URL.createObjectURL(image)}
                      alt={`Image ${index + 1}`}
                      className="w-full h-24 object-cover rounded border"
                    />
                    <button
                      onClick={() => removeImage(index)}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      ×
                    </button>
                    <p className="text-xs text-gray-600 mt-1 truncate">{image.name}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-center space-x-4">
            <button onClick={clearAll} className="btn-secondary">
              Clear All
            </button>
            <button 
              onClick={createPDF}
              disabled={(!title.trim() && !content.trim() && uploadedImages.length === 0) || isProcessing}
              className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Creating PDF...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Create PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
      </div>
    </div>
  )
}

export default PDFCreator 