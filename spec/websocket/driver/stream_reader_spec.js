var StreamReader = require("../../../lib/websocket/driver/stream_reader"),
    Buffer = require('safe-buffer').Buffer,
    test = require('jstest').Test

test.describe("StreamReader", function() { with(this) {
  define("reader", function() {
    return this._reader = this._reader || new StreamReader()
  })

  define("bytes", function(buffer) {
    var bytes = []
    for (var i = 0, n = buffer.length; i < n; i++) bytes[i] = buffer[i]
    return bytes
  })

  define("overwrite", function(buffer) {
    for (var i = 0, n = buffer.length; i < n; i++) buffer[i] = 0xff
  })

  describe("read", function() { with(this) {
    it("returns null when not enough data is queued", function() { with(this) {
      reader().put(Buffer.from([1, 2, 3]))
      assertNull( reader().read(4) )
      assertEqual( [1, 2, 3], bytes(reader().read(3)) )
    }})

    it("returns an empty buffer for a zero-length read", function() { with(this) {
      assertEqual( 0, reader().read(0).length )
      reader().put(Buffer.from([1, 2, 3]))
      assertEqual( 0, reader().read(0).length )
      assertEqual( [1, 2, 3], bytes(reader().read(3)) )
    }})

    it("copies a partial read out of a single chunk", function() { with(this) {
      var input = Buffer.from([1, 2, 3, 4, 5])
      reader().put(input)

      var output = reader().read(3)
      overwrite(input)

      assertEqual( [1, 2, 3], bytes(output) )
    }})

    it("copies an exact read of a whole chunk", function() { with(this) {
      var input = Buffer.from([1, 2, 3, 4, 5])
      reader().put(input)

      var output = reader().read(5)
      assert( output !== input )
      overwrite(input)

      assertEqual( [1, 2, 3, 4, 5], bytes(output) )
      assertNull( reader().read(1) )
    }})

    it("copies a read spanning multiple chunks", function() { with(this) {
      var first  = Buffer.from([1, 2, 3]),
          second = Buffer.from([4, 5, 6]),
          third  = Buffer.from([7, 8, 9])

      reader().put(first)
      reader().put(second)
      reader().put(third)

      var a = reader().read(2),
          b = reader().read(5)

      overwrite(first)
      overwrite(second)

      assertEqual( [1, 2], bytes(a) )
      assertEqual( [3, 4, 5, 6, 7], bytes(b) )
      assertEqual( [8, 9], bytes(reader().read(2)) )
      assertNull( reader().read(1) )
    }})

    it("does not keep a large input chunk alive through a small read", function() { with(this) {
      var input = Buffer.alloc(65536)
      input[0] = 0x81
      input[1] = 0x02
      reader().put(input)

      var output = reader().read(2)
      assertEqual( 2, output.length )
      if (input.buffer && output.buffer) assert( output.buffer !== input.buffer )

      overwrite(input)
      assertEqual( [0x81, 0x02], bytes(output) )
    }})

    it("releases a chunk once it has been fully read", function() { with(this) {
      reader().put(Buffer.from([1, 2]))
      reader().put(Buffer.from([3, 4]))

      reader().read(3)
      assertEqual( 1, reader()._queue.length )
      reader().read(1)
      assertEqual( 0, reader()._queue.length )
    }})
  }})

  describe("eachByte", function() { with(this) {
    it("yields the bytes remaining after a partial read", function() { with(this) {
      var seen = []
      reader().put(Buffer.from([1, 2, 3, 4, 5]))
      reader().read(2)
      reader().eachByte(function(octet) { seen.push(octet) })
      assertEqual( [3, 4, 5], seen )
    }})

    it("yields the bytes remaining after a read spanning chunks", function() { with(this) {
      var seen = []
      reader().put(Buffer.from([1, 2, 3]))
      reader().put(Buffer.from([4, 5, 6]))
      reader().read(4)
      reader().eachByte(function(octet) { seen.push(octet) })
      assertEqual( [5, 6], seen )
    }})
  }})
}})
