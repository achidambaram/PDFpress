import React, { useState, useCallback, useRef, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, PenTool, Image as ImageIcon, Type, MousePointer, Eye, EyeOff, RotateCcw, Trash2 } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'

// Configure pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

interface PDFSignerProps {
  onBack: () => void
}

type SignatureType = 'text' | 'handwritten' | 'draw'
type FontType = 'helvetica' | 'times' | 'courier' | 'arial'
type PositionType = 'bottom-right' | 'bottom-left' | 'center' | 'top-right' | 'top-left'

const PDFSigner: React.FC<PDFSignerProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [signatureType, setSignatureType] = useState<SignatureType>('text')
  const [signatureText, setSignatureText] = useState<string>('')
  const [signatureImage, setSignatureImage] = useState<File | null>(null)
  const [selectedFont, setSelectedFont] = useState<FontType>('helvetica')
  const [signaturePosition, setSignaturePosition] = useState<PositionType>('bottom-right')
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [pageDimensions, setPageDimensions] = useState<{ width: number; height: number } | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawingColor, setDrawingColor] = useState('#000000')
  const [brushSize, setBrushSize] = useState(2)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null)
  const contextRef = useRef<CanvasRenderingContext2D | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      setShowPreview(false)
      setPreviewImage(null)
      setPageDimensions(null)
    }
  }, [])

  const onSignatureImageDrop = useCallback((acceptedFiles: File[]) => {
    const imageFile = acceptedFiles[0]
    if (imageFile && imageFile.type.startsWith('image/')) {
      setSignatureImage(imageFile)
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

  const { getRootProps: getSignatureImageProps, getInputProps: getSignatureImageInputProps, isDragActive: isSignatureImageDragActive } = useDropzone({
    onDrop: onSignatureImageDrop,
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

  const getFont = async (pdf: PDFDocument, fontType: FontType) => {
    switch (fontType) {
      case 'helvetica':
        return await pdf.embedFont(StandardFonts.HelveticaBold)
      case 'times':
        return await pdf.embedFont(StandardFonts.TimesRomanBold)
      case 'courier':
        return await pdf.embedFont(StandardFonts.CourierBold)
      case 'arial':
        return await pdf.embedFont(StandardFonts.HelveticaBold) // Fallback for Arial
      default:
        return await pdf.embedFont(StandardFonts.HelveticaBold)
    }
  }

  const getPosition = (width: number, height: number, position: PositionType) => {
    const margin = 50
    switch (position) {
      case 'bottom-right':
        return { x: width - 200, y: margin }
      case 'bottom-left':
        return { x: margin, y: margin }
      case 'center':
        return { x: (width - 200) / 2, y: (height - 50) / 2 }
      case 'top-right':
        return { x: width - 200, y: height - margin - 50 }
      case 'top-left':
        return { x: margin, y: height - margin - 50 }
      default:
        return { x: width - 200, y: margin }
    }
  }

  // Drawing canvas functions
  const initDrawingCanvas = () => {
    const canvas = drawingCanvasRef.current
    if (!canvas) return

    canvas.width = 400
    canvas.height = 200
    canvas.style.border = '2px solid #e5e7eb'
    canvas.style.borderRadius = '8px'
    canvas.style.cursor = 'crosshair'

    const context = canvas.getContext('2d')
    if (context) {
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.strokeStyle = drawingColor
      context.lineWidth = brushSize
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      contextRef.current = context
    }
  }

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!contextRef.current) return
    
    setIsDrawing(true)
    const canvas = drawingCanvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    contextRef.current.beginPath()
    contextRef.current.moveTo(x, y)
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !contextRef.current) return

    const canvas = drawingCanvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    contextRef.current.lineTo(x, y)
    contextRef.current.stroke()
  }

  const stopDrawing = () => {
    if (!contextRef.current) return
    
    contextRef.current.closePath()
    setIsDrawing(false)
  }

  const clearDrawing = () => {
    const canvas = drawingCanvasRef.current
    const context = contextRef.current
    if (!canvas || !context) return

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
  }

  const getDrawingSignature = (): string | null => {
    const canvas = drawingCanvasRef.current
    if (!canvas) return null

    // Check if canvas has any drawing (not just white background)
    const context = canvas.getContext('2d')
    if (!context) return null

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data

    // Check if there's any non-white pixel
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] !== 255 || data[i + 1] !== 255 || data[i + 2] !== 255) {
        return canvas.toDataURL('image/png')
      }
    }

    return null
  }

  const generatePreview = async () => {
    if (!file) return

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      
      if (pdf.numPages > 0) {
        const page = await pdf.getPage(1) // Use first page for preview
        const viewport = page.getViewport({ scale: 0.5 }) // Scale down for preview
        
        setPageDimensions({ width: viewport.width, height: viewport.height })

        const canvas = previewCanvasRef.current
        if (canvas) {
          const context = canvas.getContext('2d')
          if (context) {
            canvas.width = viewport.width
            canvas.height = viewport.height

            // Render PDF page
            await page.render({
              canvasContext: context,
              viewport: viewport
            }).promise

            // Convert canvas to data URL for preview
            const dataUrl = canvas.toDataURL('image/png')
            setPreviewImage(dataUrl)
            setShowPreview(true)
          }
        }
      }
    } catch (err) {
      console.error('Preview generation error:', err)
      setError('Error generating preview. Please try again.')
    }
  }

  const drawSignaturePreview = () => {
    const canvas = previewCanvasRef.current
    if (!canvas || !pageDimensions || !showPreview) return

    const context = canvas.getContext('2d')
    if (!context) return

    // Clear previous signature preview
    context.clearRect(0, 0, canvas.width, canvas.height)
    
    // Redraw the PDF page
    if (previewImage) {
      const img = new Image()
      img.onload = () => {
        context.drawImage(img, 0, 0, canvas.width, canvas.height)
        
        // Draw signature preview
        const position = getPosition(canvas.width, canvas.height, signaturePosition)
        
        // Draw signature area highlight
        context.strokeStyle = '#10b981'
        context.lineWidth = 2
        context.setLineDash([5, 5])
        context.strokeRect(position.x - 5, position.y - 25, 210, 35)
        context.setLineDash([])
        
        // Draw signature preview
        context.fillStyle = '#10b981'
        context.font = '16px Arial'
        context.textAlign = 'left'
        
        if (signatureType === 'text' && signatureText) {
          context.fillText(signatureText, position.x, position.y)
          
          // Draw signature line
          context.strokeStyle = '#10b981'
          context.lineWidth = 1
          context.beginPath()
          context.moveTo(position.x, position.y - 10)
          context.lineTo(position.x + 150, position.y - 10)
          context.stroke()
        } else if (signatureType === 'handwritten' && signatureImage) {
          // Draw placeholder for handwritten signature
          context.fillStyle = 'rgba(16, 185, 129, 0.3)'
          context.fillRect(position.x, position.y - 40, 150, 30)
          context.fillStyle = '#10b981'
          context.font = '12px Arial'
          context.fillText('[Signature Image]', position.x + 10, position.y - 20)
          
          // Draw signature line
          context.strokeStyle = '#10b981'
          context.lineWidth = 1
          context.beginPath()
          context.moveTo(position.x, position.y - 45)
          context.lineTo(position.x + 150, position.y - 45)
          context.stroke()
        } else if (signatureType === 'draw') {
          // Draw placeholder for drawn signature
          context.fillStyle = 'rgba(16, 185, 129, 0.3)'
          context.fillRect(position.x, position.y - 40, 150, 30)
          context.fillStyle = '#10b981'
          context.font = '12px Arial'
          context.fillText('[Drawn Signature]', position.x + 10, position.y - 20)
          
          // Draw signature line
          context.strokeStyle = '#10b981'
          context.lineWidth = 1
          context.beginPath()
          context.moveTo(position.x, position.y - 45)
          context.lineTo(position.x + 150, position.y - 45)
          context.stroke()
        } else {
          // Draw placeholder text
          context.fillText('[Your Signature Here]', position.x, position.y)
          
          // Draw signature line
          context.strokeStyle = '#10b981'
          context.lineWidth = 1
          context.beginPath()
          context.moveTo(position.x, position.y - 10)
          context.lineTo(position.x + 150, position.y - 10)
          context.stroke()
        }
      }
      img.src = previewImage
    }
  }

  // Update preview when signature settings change
  useEffect(() => {
    if (showPreview) {
      drawSignaturePreview()
    }
  }, [signatureType, signatureText, signatureImage, signaturePosition, showPreview])

  // Initialize drawing canvas when signature type changes to 'draw'
  useEffect(() => {
    if (signatureType === 'draw') {
      setTimeout(initDrawingCanvas, 100)
    }
  }, [signatureType])

  // Update drawing context when color or brush size changes
  useEffect(() => {
    if (contextRef.current) {
      contextRef.current.strokeStyle = drawingColor
      contextRef.current.lineWidth = brushSize
    }
  }, [drawingColor, brushSize])

  const signPDF = async () => {
    if (!file) {
      setError('Please select a PDF file to sign')
      return
    }

    if (signatureType === 'text' && !signatureText.trim()) {
      setError('Please enter your signature text')
      return
    }

    if (signatureType === 'handwritten' && !signatureImage) {
      setError('Please upload a handwritten signature image')
      return
    }

    if (signatureType === 'draw') {
      const drawnSignature = getDrawingSignature()
      if (!drawnSignature) {
        setError('Please draw your signature')
        return
      }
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
        const position = getPosition(width, height, signaturePosition)

        if (signatureType === 'text') {
          const font = await getFont(pdf, selectedFont)
          
          // Add signature text
          lastPage.drawText(signatureText, {
            x: position.x,
            y: position.y,
            size: 16,
            font,
            color: rgb(0.2, 0.2, 0.2)
          })
          
          // Add signature line
          lastPage.drawLine({
            start: { x: position.x, y: position.y - 10 },
            end: { x: position.x + 150, y: position.y - 10 },
            thickness: 1,
            color: rgb(0.2, 0.2, 0.2)
          })
        } else if (signatureType === 'handwritten' && signatureImage) {
          try {
            const imageBytes = await signatureImage.arrayBuffer()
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

            // Calculate image dimensions to fit nicely
            const maxWidth = 150
            const maxHeight = 60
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

            // Add handwritten signature
            lastPage.drawImage(image, {
              x: position.x,
              y: position.y - displayHeight,
              width: displayWidth,
              height: displayHeight
            })

            // Add signature line below the image
            lastPage.drawLine({
              start: { x: position.x, y: position.y - displayHeight - 10 },
              end: { x: position.x + displayWidth, y: position.y - displayHeight - 10 },
              thickness: 1,
              color: rgb(0.2, 0.2, 0.2)
            })
          } catch (imgError) {
            throw new Error('Error processing signature image. Please check the image format.')
          }
        } else if (signatureType === 'draw') {
          const drawnSignature = getDrawingSignature()
          if (drawnSignature) {
            try {
              // Convert data URL to array buffer
              const response = await fetch(drawnSignature)
              const imageBytes = await response.arrayBuffer()
              
              let image
              try {
                image = await pdf.embedPng(imageBytes)
              } catch (pngError) {
                throw new Error('Error embedding drawn signature.')
              }

              // Calculate image dimensions to fit nicely
              const maxWidth = 150
              const maxHeight = 60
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

              // Add drawn signature
              lastPage.drawImage(image, {
                x: position.x,
                y: position.y - displayHeight,
                width: displayWidth,
                height: displayHeight
              })

              // Add signature line below the image
              lastPage.drawLine({
                start: { x: position.x, y: position.y - displayHeight - 10 },
                end: { x: position.x + displayWidth, y: position.y - displayHeight - 10 },
                thickness: 1,
                color: rgb(0.2, 0.2, 0.2)
              })
            } catch (imgError) {
              throw new Error('Error processing drawn signature.')
            }
          }
        }
      }

      const signedPdfBytes = await pdf.save()
      const blob = new Blob([signedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_signed.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error signing PDF. Please check your file and try again.')
      console.error('Sign error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const removeSignatureImage = () => {
    setSignatureImage(null)
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Sign PDF</h2>
        <p className="text-gray-600">Add text-based, handwritten, or drawn signatures to PDFs with live preview</p>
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
            <FileText className="w-8 h-8 text-emerald-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>
          
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-emerald-900 mb-3">Signature Options:</h4>
            
            <div className="space-y-4">
              {/* Signature Type Selection */}
              <div>
                <label className="block text-sm font-medium text-emerald-800 mb-2">
                  Signature Type
                </label>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="signatureType"
                      value="text"
                      checked={signatureType === 'text'}
                      onChange={(e) => setSignatureType(e.target.value as SignatureType)}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <Type className="w-4 h-4" />
                    <span className="text-emerald-800">Text Signature</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="signatureType"
                      value="handwritten"
                      checked={signatureType === 'handwritten'}
                      onChange={(e) => setSignatureType(e.target.value as SignatureType)}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <ImageIcon className="w-4 h-4" />
                    <span className="text-emerald-800">Upload Signature</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="signatureType"
                      value="draw"
                      checked={signatureType === 'draw'}
                      onChange={(e) => setSignatureType(e.target.value as SignatureType)}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <PenTool className="w-4 h-4" />
                    <span className="text-emerald-800">Draw Signature</span>
                  </label>
                </div>
              </div>

              {/* Text Signature Options */}
              {signatureType === 'text' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-emerald-800 mb-2">
                      Signature Text
                    </label>
                    <input
                      type="text"
                      value={signatureText}
                      onChange={(e) => setSignatureText(e.target.value)}
                      placeholder="Enter your signature text..."
                      className="w-full px-3 py-2 border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-emerald-800 mb-2">
                      Font Style
                    </label>
                    <select
                      value={selectedFont}
                      onChange={(e) => setSelectedFont(e.target.value as FontType)}
                      className="w-full px-3 py-2 border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    >
                      <option value="helvetica">Helvetica Bold</option>
                      <option value="times">Times Roman Bold</option>
                      <option value="courier">Courier Bold</option>
                      <option value="arial">Arial (Helvetica)</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Handwritten Signature Upload */}
              {signatureType === 'handwritten' && (
                <div>
                  <label className="block text-sm font-medium text-emerald-800 mb-2">
                    Upload Handwritten Signature
                  </label>
                  {!signatureImage ? (
                    <div
                      {...getSignatureImageProps()}
                      className={`border-2 border-dashed border-emerald-300 rounded-lg p-4 text-center hover:border-emerald-400 transition-colors duration-200 cursor-pointer ${isSignatureImageDragActive ? 'border-emerald-500 bg-emerald-50' : ''}`}
                    >
                      <input {...getSignatureImageInputProps()} />
                      <ImageIcon className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                      <p className="text-sm text-emerald-600">
                        {isSignatureImageDragActive ? 'Drop signature image here' : 'Drag & drop signature image here, or click to select'}
                      </p>
                      <p className="text-xs text-emerald-500 mt-1">Supports PNG, JPG, JPEG, GIF, BMP</p>
                    </div>
                  ) : (
                    <div className="bg-white border border-emerald-200 rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <ImageIcon className="w-6 h-6 text-emerald-500" />
                          <div>
                            <p className="text-sm font-medium text-gray-900">{signatureImage.name}</p>
                            <p className="text-xs text-gray-500">{formatFileSize(signatureImage.size)}</p>
                          </div>
                        </div>
                        <button
                          onClick={removeSignatureImage}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Drawing Signature Canvas */}
              {signatureType === 'draw' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-emerald-800 mb-2">
                      Draw Your Signature
                    </label>
                    <div className="bg-white border border-emerald-200 rounded-lg p-4">
                      <div className="flex flex-wrap gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-medium text-emerald-800 mb-1">
                            Color
                          </label>
                          <input
                            type="color"
                            value={drawingColor}
                            onChange={(e) => setDrawingColor(e.target.value)}
                            className="w-12 h-8 border border-gray-300 rounded cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-emerald-800 mb-1">
                            Brush Size: {brushSize}px
                          </label>
                          <input
                            type="range"
                            min="1"
                            max="10"
                            value={brushSize}
                            onChange={(e) => setBrushSize(parseInt(e.target.value))}
                            className="w-24"
                          />
                        </div>
                        <div className="flex items-end">
                          <button
                            onClick={clearDrawing}
                            className="btn-secondary flex items-center gap-1 text-sm px-3 py-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Clear
                          </button>
                        </div>
                      </div>
                      
                      <div className="flex justify-center">
                        <canvas
                          ref={drawingCanvasRef}
                          onMouseDown={startDrawing}
                          onMouseMove={draw}
                          onMouseUp={stopDrawing}
                          onMouseLeave={stopDrawing}
                          className="border-2 border-gray-300 rounded-lg cursor-crosshair"
                          style={{ maxWidth: '100%' }}
                        />
                      </div>
                      
                      <p className="text-xs text-emerald-600 mt-2 text-center">
                        Click and drag to draw your signature
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Position Selection */}
              <div>
                <label className="block text-sm font-medium text-emerald-800 mb-2">
                  Signature Position
                </label>
                <select
                  value={signaturePosition}
                  onChange={(e) => setSignaturePosition(e.target.value as PositionType)}
                  className="w-full px-3 py-2 border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                >
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="center">Center</option>
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                </select>
              </div>
            </div>

            {/* Signature Preview Features */}
            <div className="bg-emerald-100 rounded-lg p-3 mt-4">
              <h5 className="font-medium text-emerald-900 mb-2 flex items-center">
                <Eye className="w-4 h-4 mr-2" />
                Preview Features:
              </h5>
              <ul className="text-emerald-800 text-sm space-y-1">
                <li>• Live signature positioning preview</li>
                <li>• Visual signature placement indicator</li>
                <li>• Real-time preview updates</li>
                <li>• Multiple position options</li>
                <li>• Text, image, and drawn signature support</li>
                <li>• Signature line visualization</li>
              </ul>
            </div>
          </div>

          {/* Signature Preview Section */}
          {showPreview && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <h5 className="font-medium text-blue-900 mb-3 flex items-center">
                <Eye className="w-4 h-4 mr-2" />
                Signature Preview:
              </h5>
              <div className="bg-white border border-blue-300 rounded p-3 max-h-96 overflow-auto">
                <canvas
                  ref={previewCanvasRef}
                  className="border border-gray-300 rounded mx-auto block"
                  style={{ maxWidth: '100%', height: 'auto' }}
                />
              </div>
              <p className="text-xs text-blue-600 mt-2 text-center">
                Green outline shows where your signature will be placed. Adjust position and settings above to see changes.
              </p>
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
        {file && !showPreview && (
          <button
            onClick={generatePreview}
            className="btn-secondary flex items-center gap-2"
          >
            <Eye className="w-4 h-4" />
            Show Preview
          </button>
        )}
        {file && showPreview && (
          <button
            onClick={() => setShowPreview(false)}
            className="btn-secondary flex items-center gap-2"
          >
            <EyeOff className="w-4 h-4" />
            Hide Preview
          </button>
        )}
        <button 
          onClick={signPDF}
          disabled={!file || (signatureType === 'text' && !signatureText.trim()) || (signatureType === 'handwritten' && !signatureImage) || (signatureType === 'draw' && !getDrawingSignature()) || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Signing PDF...
            </>
          ) : (
            <>
              <PenTool className="w-4 h-4" />
              Sign PDF
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFSigner 