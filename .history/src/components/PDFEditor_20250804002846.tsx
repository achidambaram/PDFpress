import React, { useState, useCallback, useEffect, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Edit3, Type, Image as ImageIcon, Plus, Trash2, Move, Palette } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'

// Configure pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

interface PDFEditorProps {
  onBack: () => void
}

interface TextElement {
  id: string
  text: string
  x: number
  y: number
  fontSize: number
  font: string
  color: string
  page: number
}

interface ImageElement {
  id: string
  file: File
  x: number
  y: number
  width: number
  height: number
  page: number
}

const PDFEditor: React.FC<PDFEditorProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedPage, setSelectedPage] = useState(1)
  const [textElements, setTextElements] = useState<TextElement[]>([])
  const [imageElements, setImageElements] = useState<ImageElement[]>([])
  const [editingElement, setEditingElement] = useState<string | null>(null)
  const [showTextEditor, setShowTextEditor] = useState(false)
  const [showImageUpload, setShowImageUpload] = useState(false)
  const [pdfDocument, setPdfDocument] = useState<any>(null)
  const [totalPages, setTotalPages] = useState(1)
  const [previewScale, setPreviewScale] = useState(1.0)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Text editor state
  const [newText, setNewText] = useState('')
  const [textFont, setTextFont] = useState('Helvetica')
  const [textSize, setTextSize] = useState(12)
  const [textColor, setTextColor] = useState('#000000')

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      setTextElements([])
      setImageElements([])
      setSelectedPage(1)
      loadPDFPreview(pdfFile)
    }
  }, [])

  const loadPDFPreview = async (pdfFile: File) => {
    try {
      const arrayBuffer = await pdfFile.arrayBuffer()
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
      const pdf = await loadingTask.promise
      
      setPdfDocument(pdf)
      setTotalPages(pdf.numPages)
      
      // Render the first page
      renderPage(1, pdf)
    } catch (error) {
      console.error('Error loading PDF preview:', error)
      setError('Error loading PDF preview')
    }
  }

  const renderPage = async (pageNum: number, pdf?: any) => {
    if (!canvasRef.current) return
    
    const pdfDoc = pdf || pdfDocument
    if (!pdfDoc) return

    try {
      const page = await pdfDoc.getPage(pageNum)
      const canvas = canvasRef.current
      const context = canvas.getContext('2d')
      
      if (!context) return

      const viewport = page.getViewport({ scale: previewScale })
      canvas.height = viewport.height
      canvas.width = viewport.width

      const renderContext = {
        canvasContext: context,
        viewport: viewport
      }

      await page.render(renderContext).promise
      
      // Draw text elements on top
      drawTextElements(context, viewport)
      drawImageElements(context, viewport)
      
    } catch (error) {
      console.error('Error rendering page:', error)
    }
  }

  const drawTextElements = (context: CanvasRenderingContext2D, viewport: any) => {
    const pageTextElements = textElements.filter(el => el.page === selectedPage)
    
    pageTextElements.forEach(element => {
      context.font = `${element.fontSize * previewScale}px ${element.font}`
      context.fillStyle = element.color
      context.fillText(element.text, element.x * previewScale, viewport.height - (element.y * previewScale))
    })
  }

  const drawImageElements = (context: CanvasRenderingContext2D, viewport: any) => {
    const pageImageElements = imageElements.filter(el => el.page === selectedPage)
    
    pageImageElements.forEach(element => {
      // Create a placeholder rectangle for images
      context.fillStyle = '#e5e7eb'
      context.strokeStyle = '#9ca3af'
      context.lineWidth = 2
      context.setLineDash([5, 5])
      context.strokeRect(
        element.x * previewScale, 
        viewport.height - (element.y * previewScale), 
        element.width * previewScale, 
        element.height * previewScale
      )
      context.fillRect(
        element.x * previewScale, 
        viewport.height - (element.y * previewScale), 
        element.width * previewScale, 
        element.height * previewScale
      )
      context.setLineDash([])
      
      // Add image label
      context.fillStyle = '#6b7280'
      context.font = `${12 * previewScale}px Arial`
      context.fillText(
        'Image', 
        element.x * previewScale + 5, 
        viewport.height - (element.y * previewScale) + 20
      )
    })
  }

  useEffect(() => {
    if (pdfDocument) {
      renderPage(selectedPage)
    }
  }, [selectedPage, textElements, imageElements, previewScale, pdfDocument])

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

  const addTextElement = () => {
    const newElement: TextElement = {
      id: `text-${Date.now()}`,
      text: newText || 'New Text',
      x: 50,
      y: 750,
      fontSize: textSize,
      font: textFont,
      color: textColor,
      page: selectedPage
    }
    setTextElements([...textElements, newElement])
    setNewText('')
    setShowTextEditor(false)
  }

  const updateTextElement = (id: string, updates: Partial<TextElement>) => {
    setTextElements(textElements.map(el => 
      el.id === id ? { ...el, ...updates } : el
    ))
  }

  const removeTextElement = (id: string) => {
    setTextElements(textElements.filter(el => el.id !== id))
  }

  const addImageElement = (imageFile: File) => {
    const newElement: ImageElement = {
      id: `image-${Date.now()}`,
      file: imageFile,
      x: 50,
      y: 600,
      width: 200,
      height: 150,
      page: selectedPage
    }
    setImageElements([...imageElements, newElement])
    setShowImageUpload(false)
  }

  const updateImageElement = (id: string, updates: Partial<ImageElement>) => {
    setImageElements(imageElements.map(el => 
      el.id === id ? { ...el, ...updates } : el
    ))
  }

  const removeImageElement = (id: string) => {
    setImageElements(imageElements.filter(el => el.id !== id))
  }

  const getFontFromName = (fontName: string) => {
    switch (fontName) {
      case 'Helvetica': return StandardFonts.Helvetica
      case 'Helvetica-Bold': return StandardFonts.HelveticaBold
      case 'Times-Roman': return StandardFonts.TimesRoman
      case 'Times-Bold': return StandardFonts.TimesRomanBold
      case 'Courier': return StandardFonts.Courier
      case 'Courier-Bold': return StandardFonts.CourierBold
      default: return StandardFonts.Helvetica
    }
  }

  const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    return result ? {
      r: parseInt(result[1], 16) / 255,
      g: parseInt(result[2], 16) / 255,
      b: parseInt(result[3], 16) / 255
    } : { r: 0, g: 0, b: 0 }
  }

  const editPDF = async () => {
    if (!file) {
      setError('Please select a PDF file to edit')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()

      // Process text elements
      for (const textEl of textElements) {
        if (textEl.page <= pages.length) {
          const page = pages[textEl.page - 1]
          const font = await pdf.embedFont(getFontFromName(textEl.font))
          const color = hexToRgb(textEl.color)
          
          page.drawText(textEl.text, {
            x: textEl.x,
            y: textEl.y,
            size: textEl.fontSize,
            font,
            color: rgb(color.r, color.g, color.b)
          })
        }
      }

      // Process image elements
      for (const imageEl of imageElements) {
        if (imageEl.page <= pages.length) {
          try {
            const page = pages[imageEl.page - 1]
            const imageBytes = await imageEl.file.arrayBuffer()
            
            let embeddedImage
            if (imageEl.file.type === 'image/png') {
              embeddedImage = await pdf.embedPng(imageBytes)
            } else {
              embeddedImage = await pdf.embedJpg(imageBytes)
            }
            
            page.drawImage(embeddedImage, {
              x: imageEl.x,
              y: imageEl.y,
              width: imageEl.width,
              height: imageEl.height
            })
          } catch (imageError) {
            console.log('Failed to embed image:', imageError)
          }
        }
      }

      const editedPdfBytes = await pdf.save()
      const blob = new Blob([editedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_edited.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error editing PDF. Please check your file and try again.')
      console.error('Edit error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const pageElements = [...textElements, ...imageElements].filter(el => el.page === selectedPage)

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Edit PDF</h2>
        <p className="text-gray-600">Edit text, images, and content in your PDF</p>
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

      {/* Editor Interface */}
      {file && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel - Tools */}
          <div className="space-y-4">
            <div className="card">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-semibold text-gray-900 text-lg">Editing Tools</h3>
                <div className="text-sm text-gray-500">
                  {pageElements.length} elements
                </div>
              </div>
              
              {/* Text Tools */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Type className="w-4 h-4 text-blue-600" />
                    <span className="font-medium text-gray-800">Text Elements</span>
                  </div>
                  <button
                    onClick={() => setShowTextEditor(true)}
                    className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add Text
                  </button>
                </div>
                
                {textElements.filter(el => el.page === selectedPage).length === 0 && (
                  <div className="text-center py-6 text-gray-500 text-sm">
                    No text elements added yet
                  </div>
                )}
                
                {textElements.filter(el => el.page === selectedPage).map((el, index) => (
                  <div key={el.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        <span className="text-sm font-medium text-gray-700">Text Element {index + 1}</span>
                      </div>
                      <button
                        onClick={() => removeTextElement(el.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                        title="Remove text element"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Content</label>
                        <input
                          type="text"
                          value={el.text}
                          onChange={(e) => updateTextElement(el.id, { text: e.target.value })}
                          className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="Enter text content..."
                        />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">X Position</label>
                          <input
                            type="number"
                            value={el.x}
                            onChange={(e) => updateTextElement(el.id, { x: parseInt(e.target.value) || 0 })}
                            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="X"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Y Position</label>
                          <input
                            type="number"
                            value={el.y}
                            onChange={(e) => updateTextElement(el.id, { y: parseInt(e.target.value) || 0 })}
                            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="Y"
                          />
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Font</label>
                          <select
                            value={el.font}
                            onChange={(e) => updateTextElement(el.id, { font: e.target.value })}
                            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          >
                            <option value="Helvetica">Helvetica</option>
                            <option value="Helvetica-Bold">Helvetica Bold</option>
                            <option value="Times-Roman">Times Roman</option>
                            <option value="Times-Bold">Times Bold</option>
                            <option value="Courier">Courier</option>
                            <option value="Courier-Bold">Courier Bold</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Size</label>
                          <input
                            type="number"
                            value={el.fontSize}
                            onChange={(e) => updateTextElement(el.id, { fontSize: parseInt(e.target.value) || 12 })}
                            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            min="8"
                            max="72"
                          />
                        </div>
                      </div>
                      
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Color</label>
                        <div className="flex items-center space-x-2">
                          <input
                            type="color"
                            value={el.color}
                            onChange={(e) => updateTextElement(el.id, { color: e.target.value })}
                            className="w-12 h-8 border border-gray-300 rounded-md cursor-pointer"
                          />
                          <span className="text-xs text-gray-500">{el.color}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Image Tools */}
              <div className="space-y-4 mt-8 pt-6 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <ImageIcon className="w-4 h-4 text-green-600" />
                    <span className="font-medium text-gray-800">Image Elements</span>
                  </div>
                  <button
                    onClick={() => setShowImageUpload(true)}
                    className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 transition-colors"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add Image
                  </button>
                </div>
                
                {imageElements.filter(el => el.page === selectedPage).length === 0 && (
                  <div className="text-center py-6 text-gray-500 text-sm">
                    No image elements added yet
                  </div>
                )}
                
                {imageElements.filter(el => el.page === selectedPage).map((el, index) => (
                  <div key={el.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        <span className="text-sm font-medium text-gray-700">Image Element {index + 1}</span>
                      </div>
                      <button
                        onClick={() => removeImageElement(el.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                        title="Remove image element"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">X Position</label>
                          <input
                            type="number"
                            value={el.x}
                            onChange={(e) => updateImageElement(el.id, { x: parseInt(e.target.value) || 0 })}
                            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                            placeholder="X"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Y Position</label>
                          <input
                            type="number"
                            value={el.y}
                            onChange={(e) => updateImageElement(el.id, { y: parseInt(e.target.value) || 0 })}
                            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                            placeholder="Y"
                          />
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Width</label>
                          <input
                            type="number"
                            value={el.width}
                            onChange={(e) => updateImageElement(el.id, { width: parseInt(e.target.value) || 200 })}
                            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                            placeholder="Width"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Height</label>
                          <input
                            type="number"
                            value={el.height}
                            onChange={(e) => updateImageElement(el.id, { height: parseInt(e.target.value) || 150 })}
                            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                            placeholder="Height"
                          />
                        </div>
                      </div>
                      
                      <div className="text-xs text-gray-500">
                        File: {el.file.name}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Center Panel - Preview */}
          <div className="lg:col-span-2">
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Page Preview</h3>
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-600">Scale:</span>
                    <select
                      value={previewScale}
                      onChange={(e) => setPreviewScale(parseFloat(e.target.value))}
                      className="border border-gray-300 rounded px-2 py-1 text-sm"
                    >
                      <option value={0.5}>50%</option>
                      <option value={0.75}>75%</option>
                      <option value={1.0}>100%</option>
                      <option value={1.25}>125%</option>
                      <option value={1.5}>150%</option>
                    </select>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-600">Page:</span>
                    <select
                      value={selectedPage}
                      onChange={(e) => setSelectedPage(parseInt(e.target.value))}
                      className="border border-gray-300 rounded px-2 py-1 text-sm"
                    >
                      {Array.from({ length: totalPages }, (_, i) => (
                        <option key={i + 1} value={i + 1}>{i + 1}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="bg-gray-100 border-2 border-gray-300 rounded-lg p-4 overflow-auto max-h-96">
                <canvas
                  ref={canvasRef}
                  className="mx-auto border border-gray-400 bg-white"
                  style={{ maxWidth: '100%', height: 'auto' }}
                />
                <div className="text-center mt-2">
                  <p className="text-sm text-gray-600">
                    {pageElements.length} elements on this page
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Text Editor Modal */}
      {showTextEditor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <h3 className="font-semibold text-gray-900 mb-4">Add Text Element</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Text Content</label>
                <textarea
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2"
                  rows={3}
                  placeholder="Enter text content..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Font</label>
                  <select
                    value={textFont}
                    onChange={(e) => setTextFont(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2"
                  >
                    <option value="Helvetica">Helvetica</option>
                    <option value="Helvetica-Bold">Helvetica Bold</option>
                    <option value="Times-Roman">Times Roman</option>
                    <option value="Times-Bold">Times Bold</option>
                    <option value="Courier">Courier</option>
                    <option value="Courier-Bold">Courier Bold</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Size</label>
                  <input
                    type="number"
                    value={textSize}
                    onChange={(e) => setTextSize(parseInt(e.target.value) || 12)}
                    className="w-full border border-gray-300 rounded px-3 py-2"
                    min="8"
                    max="72"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="w-full h-10 border border-gray-300 rounded"
                />
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setShowTextEditor(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  onClick={addTextElement}
                  className="btn-primary"
                >
                  Add Text
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Image Upload Modal */}
      {showImageUpload && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <h3 className="font-semibold text-gray-900 mb-4">Add Image Element</h3>
            <div className="space-y-4">
              <div
                {...getRootProps()}
                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-gray-400"
              >
                <input {...getInputProps()} accept="image/*" />
                <ImageIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">Drop an image here or click to select</p>
                <p className="text-sm text-gray-500 mt-2">Supports PNG, JPG, JPEG</p>
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setShowImageUpload(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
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
          onClick={editPDF}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Edit3 className="w-4 h-4" />
              Save Edited PDF
            </>
          )}
        </button>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How to use the PDF Editor:</h4>
        <ul className="text-blue-800 text-sm space-y-1">
          <li>• Upload a PDF file using drag & drop or click to browse</li>
          <li>• Use the "Add Text" button to add new text elements</li>
          <li>• Use the "Add Image" button to insert images</li>
          <li>• Adjust position, size, font, and color of elements</li>
          <li>• See your changes in real-time in the preview area</li>
          <li>• Click "Save Edited PDF" to download your changes</li>
        </ul>
      </div>
    </div>
  )
}

export default PDFEditor 