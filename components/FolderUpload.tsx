'use client'

import { useRef, useState } from 'react'

interface FolderUploadProps {
  onFiles: (files: FileList) => void
  selectedName: string | null
  fileCount: number
}

export function FolderUpload({ onFiles, selectedName, fileCount }: FolderUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      onFiles(e.target.files)
    }
  }

  return (
    <div
      className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
        dragging ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
      }`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        // @ts-expect-error webkitdirectory is non-standard
        webkitdirectory=""
        multiple
        onChange={handleChange}
      />
      {selectedName ? (
        <div>
          <p className="text-sm font-medium text-gray-900">{selectedName}</p>
          <p className="text-xs text-gray-500 mt-1">{fileCount} files selected</p>
        </div>
      ) : (
        <div>
          <div className="text-3xl mb-2">📁</div>
          <p className="text-sm font-medium text-gray-700">Upload a local folder</p>
          <p className="text-xs text-gray-500 mt-1">Click or drag & drop</p>
          <p className="text-xs text-gray-400 mt-1">Chrome / Edge only</p>
        </div>
      )}
    </div>
  )
}
