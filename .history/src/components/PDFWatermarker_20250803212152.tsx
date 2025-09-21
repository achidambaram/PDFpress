import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Image, Type, Settings } from 'lucide-react'

interface PDFWatermarkerProps {
  onBack: () => void
}

type WatermarkType = 'text' | 'image'

const PDFWatermarker: React.FC<PDFWatermarkerProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [watermarkType, setWatermarkType] = useState<WatermarkType>('text')
  const [watermarkText, setWatermarkText] = useState<string>('DRAFT')
  const [watermarkImage, setWatermarkImage] = useState<File | null>(null)
  const [fontSize, setFontSize] = useState<number>(48)
  const [opacity, setOpacity] = useState<number>(50)
  const [position, setPosition] = useState<string>('center')
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDropPDF = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
    }
  }, [])

  const onDropImage = useCallback((acceptedFiles: File[]) => {
    const imageFile = acceptedFiles[0]
    if (imageFile && imageFile.type.startsWith('image/')) {
      setWatermarkImage(imageFile)
      setError(null)
    }
  }, [])

  const { getRootProps: getPDFRootProps, getInputProps: getPDFInputProps, isDragActive: isPDFDragActive } = useDropzone({
    onDrop: onDropPDF,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const { getRootProps: getImageRootProps, getInputProps: getImageInputProps, isDragActive: isImageDragActive } = useDropzone({
    onDrop: onDropImage,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp']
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

  const addWatermark = async () => {
    if (!file) {
      setError('Please select a PDF file')
      return
    }

    if (watermarkType === 'text' && !watermarkText.trim()) {
      setError('Please enter watermark text')
      return
    }

    if (watermarkType === 'image' && !watermarkImage) {
      setError('Please select a watermark image')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()

      if (watermarkType === 'text') {
        const font = await pdf.embedFont(StandardFonts.HelveticaBold)
        
        pages.forEach((page) => {
          const { width, height } = page.getSize()
          const textWidth = font.widthOfTextAtSize(watermarkText, fontSize)
          const textHeight = font.heightAtSize(fontSize)
          
          let x: number, y: number
          
          switch (position) {
            case 'top-left':
              x = 50
              y = height - 50 - textHeight
              break
            case 'top-right':
              x = width - textWidth - 50
              y = height - 50 - textHeight
              break
            case 'bottom-left':
              x = 50
              y = 50
              break
            case 'bottom-right':
              x = width - textWidth - 50
              y = 50
              break
            default: // center
              x = (width - textWidth) / 2
              y = (height - textHeight) / 2
          }

          page.drawText(watermarkText, {
            x,
            y,
            size: fontSize,
            font,
            color: rgb(0.5, 0.5, 0.5),
            opacity: opacity / 100
          })
        })
      } else if (watermarkType === 'image' && watermarkImage) {
        const imageBytes = await watermarkImage.arrayBuffer()
        let image
        try {
          image = await pdf.embedPng(imageBytes)
        } catch (pngError) {
          try {
            image = await pdf.embedJpg(imageBytes)
          } catch (jpgError) {
            throw new Error('Unsupported image format. Please use PNG or JPG images.')
          }
        }
        
        pages.forEach((page) => {
          const { width, height } = page.getSize()
          const imageWidth = 200 // Fixed width for watermark
          const imageHeight = (image.height * imageWidth) / image.width
          
          let x: number, y: number
          
          switch (position) {
            case 'top-left':
              x = 50
              y = height - 50 - imageHeight
              break
            case 'top-right':
              x = width - imageWidth - 50
              y = height - 50 - imageHeight
              break
            case 'bottom-left':
              x = 50
              y = 50
              break
            case 'bottom-right':
              x = width - imageWidth - 50
              y = 50
              break
            default: // center
              x = (width - imageWidth) / 2
              y = (height - imageHeight) / 2
          }

          page.drawImage(image, {
            x,
            y,
            width: imageWidth,
            height: imageHeight,
            opacity: opacity / 100
          })
        })
      }

      const watermarkedPdfBytes = await pdf.save()
      const blob = new Blob([watermarkedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_watermarked.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error adding watermark. Please check your files and try again.')
      console.error('Watermark error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Add Watermark</h2>
        <p className="text-gray-600">Add text or image watermarks to your PDF</p>
      </div>

      {/* PDF Dropzone */}
      {!file && (
        <div
          {...getPDFRootProps()}
          className={`dropzone ${isPDFDragActive ? 'dropzone-active' : ''}`}
        >
          <input {...getPDFInputProps()} />
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-lg font-medium text-gray-900 mb-2">
            {isPDFDragActive ? 'Drop PDF here' : 'Drag & drop a PDF file here'}
          </p>
          <p className="text-gray-600">or click to select file</p>
        </div>
      )}

      {/* Watermark Settings */}
      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <FileText className="w-8 h-8 text-red-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>

          <div className="space-y-6">
            {/* Watermark Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Watermark Type
              </label>
              <div className="flex space-x-4">
                <button
                  onClick={() => setWatermarkType('text')}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-lg border ${
                    watermarkType === 'text'
                      ? 'border-primary-500 bg-primary-50 text-primary-700'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Type className="w-4 h-4" />
                  <span>Text</span>
                </button>
                <button
                  onClick={() => setWatermarkType('image')}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-lg border ${
                    watermarkType === 'image'
                      ? 'border-primary-500 bg-primary-50 text-primary-700'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Image className="w-4 h-4" />
                  <span>Image</span>
                </button>
              </div>
            </div>

            {/* Text Watermark */}
            {watermarkType === 'text' && (
              <div>
                <label htmlFor="watermarkText" className="block text-sm font-medium text-gray-700 mb-2">
                  Watermark Text
                </label>
                <input
                  type="text"
                  id="watermarkText"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder="Enter watermark text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
            )}

            {/* Image Watermark */}
            {watermarkType === 'image' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Watermark Image
                </label>
                {!watermarkImage ? (
                  <div
                    {...getImageRootProps()}
                    className={`dropzone ${isImageDragActive ? 'dropzone-active' : ''}`}
                  >
                    <input {...getImageInputProps()} />
                    <Image className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-600">
                      {isImageDragActive ? 'Drop image here' : 'Drag & drop image or click to browse'}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                    <Image className="w-6 h-6 text-green-500" />
                    <span className="text-sm text-gray-700">{watermarkImage.name}</span>
                    <button
                      onClick={() => setWatermarkImage(null)}
                      className="text-red-500 hover:text-red-700"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Settings */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="fontSize" className="block text-sm font-medium text-gray-700 mb-2">
                  {watermarkType === 'text' ? 'Font Size' : 'Image Size'}
                </label>
                <input
                  type="range"
                  id="fontSize"
                  min="12"
                  max="120"
                  value={fontSize}
                  onChange={(e) => setFontSize(parseInt(e.target.value))}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">{fontSize}px</p>
              </div>

              <div>
                <label htmlFor="opacity" className="block text-sm font-medium text-gray-700 mb-2">
                  Opacity
                </label>
                <input
                  type="range"
                  id="opacity"
                  min="10"
                  max="100"
                  value={opacity}
                  onChange={(e) => setOpacity(parseInt(e.target.value))}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">{opacity}%</p>
              </div>

              <div>
                <label htmlFor="position" className="block text-sm font-medium text-gray-700 mb-2">
                  Position
                </label>
                <select
                  id="position"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="center">Center</option>
                  <option value="top-left">Top Left</option>
                  <option value="top-right">Top Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="bottom-right">Bottom Right</option>
                </select>
              </div>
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
          onClick={addWatermark}
          disabled={!file || isProcessing || (watermarkType === 'text' && !watermarkText.trim()) || (watermarkType === 'image' && !watermarkImage)}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Adding Watermark...
            </>
          ) : (
            <>
              <Settings className="w-4 h-4" />
              Add Watermark
            </>
          )}
        </button>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How it works:</h4>
        <ul className="text-blue-800 text-sm space-y-1">
          <li>• Upload a PDF file using drag & drop or click to browse</li>
          <li>• Choose between text or image watermark</li>
          <li>• Customize size, opacity, and position</li>
          <li>• Click "Add Watermark" to process your PDF</li>
          <li>• Your watermarked PDF will download automatically</li>
        </ul>
      </div>
    </div>
  )
}

export default PDFWatermarker 